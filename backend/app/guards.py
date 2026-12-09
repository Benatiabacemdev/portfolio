"""Garde-fous autour d'un appel LLM : nombre d'appels simultanés et durée totale.

- Sémaphore : au-delà de LLM_MAX_CONCURRENCY appels en cours, les suivants attendent leur tour.
- Délai global : le SDK a son propre timeout, mais il le retente (max_retries) ; la durée réelle
  pourrait atteindre timeout × (max_retries + 1). Ici, une seule échéance couvre tout :
  l'attente du sémaphore, les retries et le streaming. Passé LLM_TIMEOUT_S, TimeoutError.

L'échéance est appliquée à chaque attente du fournisseur, et pas autour du `yield` : le temps
passé à envoyer un morceau au navigateur n'appartient pas à ce générateur, et une annulation
reçue à ce moment-là échapperait au timeout.
"""

import asyncio
from collections.abc import AsyncGenerator

from app.config import Settings
from app.llm import ChatMessage, StreamChat


async def guarded_stream(
    stream_chat: StreamChat,
    system: str,
    messages: list[ChatMessage],
    settings: Settings,
    semaphore: asyncio.Semaphore,
) -> AsyncGenerator[str]:
    deadline = asyncio.get_running_loop().time() + settings.llm_timeout_s

    async with asyncio.timeout_at(deadline):
        await semaphore.acquire()
    try:
        chunks = stream_chat(system, messages, settings)
        try:
            while True:
                async with asyncio.timeout_at(deadline):
                    try:
                        text = await anext(chunks)
                    except StopAsyncIteration:
                        break
                yield text
        finally:
            # Ferme la connexion au fournisseur, y compris si le visiteur quitte la page en cours de réponse.
            await chunks.aclose()
    finally:
        semaphore.release()
