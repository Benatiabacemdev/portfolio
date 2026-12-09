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
from pydantic import BaseModel

from app.config import Settings, get_settings
from app.llm import ChatMessage, get_stream_chat

logger = logging.getLogger(__name__)
router = APIRouter()

ERROR_MESSAGE = "Le service est momentanément indisponible. Réessayez dans un instant."


class IncomingMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    lang: str
    messages: list[IncomingMessage]


class PreparedChat(BaseModel):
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

    return PreparedChat(system=system, messages=sanitize_history(body.messages, settings))


@router.post("/api/chat", response_class=EventSourceResponse)
async def chat(
    chat: Annotated[PreparedChat, Depends(prepare_chat)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AsyncIterator[ServerSentEvent]:
    stream_chat = get_stream_chat(settings)
    try:
        async for text in stream_chat(chat.system, chat.messages, settings):
            yield ServerSentEvent(data=text)
    except Exception as exc:
        # Ni la question ni la réponse dans les logs (données des visiteurs) : seulement le type d'erreur.
        logger.error("Échec du fournisseur LLM : %s", type(exc).__name__)
        yield ServerSentEvent(event="error", data=ERROR_MESSAGE)
        return
    yield ServerSentEvent(event="done", data="")
