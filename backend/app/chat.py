"""POST /api/chat : répond à une question à partir du CV, en streaming SSE.

Le serveur est sans état : le front renvoie tout l'historique à chaque question.
Cet historique vient du navigateur, donc il n'est pas fiable : il est filtré avant l'appel au LLM.

Événements envoyés au front :
  data: "morceau de texte"               (événement par défaut, autant que nécessaire)
  event: done                            (fin normale)
  event: error  data: "message"          (erreur après le début du flux : le statut HTTP est déjà parti)
"""

import logging
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.sse import EventSourceResponse, ServerSentEvent
from pydantic import BaseModel, Field

from app.chat_log import Status, record_exchange
from app.config import Settings, get_settings
from app.guards import guarded_stream
from app.llm import ChatMessage, get_stream_chat

logger = logging.getLogger(__name__)
router = APIRouter()

# Bornes larges de la requête brute, avant tout traitement : au-delà, 422 sans rien lire de plus.
# Les limites fines (MAX_MESSAGE_CHARS, MAX_HISTORY_TURNS) s'appliquent ensuite.
MAX_MESSAGES_PER_REQUEST = 100
MAX_RAW_MESSAGE_CHARS = 20_000

ERROR_MESSAGE = "Le service est momentanément indisponible. Réessayez dans un instant."


class IncomingMessage(BaseModel):
    role: str = Field(max_length=20)
    content: str = Field(max_length=MAX_RAW_MESSAGE_CHARS)


class ChatRequest(BaseModel):
    lang: str = Field(max_length=10)
    messages: list[IncomingMessage] = Field(max_length=MAX_MESSAGES_PER_REQUEST)


class PreparedChat(BaseModel):
    lang: str
    question: str
    system: str
    messages: list[ChatMessage]


def sanitize_history(messages: list[IncomingMessage], settings: Settings) -> list[ChatMessage]:
    """Garde les rôles user/assistant, les N derniers échanges, et borne la taille de chaque message.

    Le prompt système vient toujours du serveur : un message « system » envoyé par le client est ignoré.
    """
    kept: list[ChatMessage] = [
        {"role": m.role, "content": m.content.strip()[: settings.max_message_chars]}
        for m in messages
        if m.role in ("user", "assistant") and m.content.strip()
    ]
    return kept[-(settings.max_history_turns * 2) :]


def prepare_chat(
    body: ChatRequest, request: Request, settings: Annotated[Settings, Depends(get_settings)]
) -> PreparedChat:
    """Validation faite avant l'ouverture du flux : une erreur ici renvoie un vrai statut 400."""
    system = request.app.state.system_prompts.get(body.lang)
    if system is None:
        raise HTTPException(400, "Langue non prise en charge.")

    question = body.messages[-1] if body.messages else None
    if question is None or question.role != "user" or not question.content.strip():
        raise HTTPException(400, "Le dernier message doit être une question non vide.")
    if len(question.content.strip()) > settings.max_message_chars:
        raise HTTPException(400, f"La question dépasse {settings.max_message_chars} caractères.")

    return PreparedChat(
        lang=body.lang,
        question=question.content.strip(),
        system=system,
        messages=sanitize_history(body.messages, settings),
    )


@router.post("/api/chat", response_class=EventSourceResponse)
async def chat(
    chat: Annotated[PreparedChat, Depends(prepare_chat)],
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
) -> AsyncIterator[ServerSentEvent]:
    stream = guarded_stream(
        get_stream_chat(settings), chat.system, chat.messages, settings, request.app.state.llm_semaphore
    )
    answer: list[str] = []
    # Si le visiteur part (fermeture de la page, bouton Stop), Starlette ferme ce générateur pendant
    # un yield : le statut reste « interrupted » et le finally enregistre la réponse partielle.
    status: Status = "interrupted"
    try:
        try:
            async for text in stream:
                answer.append(text)
                yield ServerSentEvent(data=text)
        except Exception as exc:
            # Ni la question ni la réponse dans les logs (données des visiteurs) : seulement le type d'erreur.
            logger.error("Échec du fournisseur LLM : %s", type(exc).__name__)
            status = "error"
            yield ServerSentEvent(event="error", data=ERROR_MESSAGE)
            return
        status = "done"
        yield ServerSentEvent(event="done", data="")
    finally:
        if settings.chat_log_enabled:
            record_exchange(
                settings.chat_log_dir,
                lang=chat.lang,
                question=chat.question,
                answer="".join(answer),
                status=status,
                max_bytes=settings.chat_log_max_mb * 1024 * 1024,
            )
