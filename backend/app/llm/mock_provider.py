"""Faux fournisseur : aucun appel réseau, aucun coût. Sert aux tests et au test de charge k6."""

import asyncio
from collections.abc import AsyncIterator

from app.config import Settings
from app.llm.base import ChatMessage

MOCK_ANSWER = "Ceci est une réponse simulée. Le fournisseur mock ne lit pas le CV et ne contacte aucun LLM."


async def stream_chat(system: str, messages: list[ChatMessage], settings: Settings) -> AsyncIterator[str]:
    # Simule le temps d'attente du premier token d'un vrai LLM.
    await asyncio.sleep(settings.mock_delay_s)
    for word in MOCK_ANSWER.split(" "):
        yield word + " "
