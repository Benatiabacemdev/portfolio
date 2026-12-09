"""Choix du fournisseur LLM selon LLM_PROVIDER."""

from app.config import Settings
from app.llm import mock_provider, openai_provider
from app.llm.base import ChatMessage, StreamChat

_PROVIDERS: dict[str, StreamChat] = {
    "mock": mock_provider.stream_chat,
    "openai": openai_provider.stream_chat,
}


def get_stream_chat(settings: Settings) -> StreamChat:
    return _PROVIDERS[settings.llm_provider]


async def close_providers() -> None:
    await openai_provider.close_clients()


__all__ = ["ChatMessage", "StreamChat", "close_providers", "get_stream_chat"]
