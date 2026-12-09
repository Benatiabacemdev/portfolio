"""Contrat commun à tous les fournisseurs LLM.

Chaque fournisseur expose une fonction `stream_chat(system, messages, settings)` qui renvoie
la réponse morceau par morceau. L'endpoint ne connaît que ce contrat, jamais le SDK utilisé.
"""

from collections.abc import AsyncGenerator
from typing import Literal, Protocol, TypedDict

from app.config import Settings


class ChatMessage(TypedDict):
    role: Literal["user", "assistant"]
    content: str


class StreamChat(Protocol):
    def __call__(
        self, system: str, messages: list[ChatMessage], settings: Settings
    ) -> AsyncGenerator[str]: ...
