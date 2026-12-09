"""Fournisseur OpenAI : client asynchrone, réponse en streaming, sans état.

- Async : un appel en cours ne bloque pas les autres requêtes du serveur.
- Sans état : l'historique arrive avec chaque requête, rien n'est gardé entre deux visiteurs.
- Retries : le SDK retente déjà les erreurs 429/5xx avant le premier token (max_retries).
"""

from collections.abc import AsyncIterator

from openai import AsyncOpenAI

from app.config import Settings
from app.llm.base import ChatMessage

# Un client par configuration, réutilisé d'un appel à l'autre (il garde ses connexions HTTP ouvertes).
_clients: dict[tuple[str, float, int], AsyncOpenAI] = {}


def _client(api_key: str, timeout_s: float, max_retries: int) -> AsyncOpenAI:
    # Créé au premier appel, pas à l'import : sans clé, le mode mock et les tests fonctionnent.
    key = (api_key, timeout_s, max_retries)
    if key not in _clients:
        _clients[key] = AsyncOpenAI(api_key=api_key, timeout=timeout_s, max_retries=max_retries)
    return _clients[key]


async def close_clients() -> None:
    """Ferme les connexions HTTP ouvertes, dans la boucle asyncio qui les a créées (arrêt du serveur, tests)."""
    for client in _clients.values():
        await client.close()
    _clients.clear()


async def stream_chat(system: str, messages: list[ChatMessage], settings: Settings) -> AsyncIterator[str]:
    client = _client(settings.openai_api_key, settings.llm_timeout_s, settings.llm_max_retries)

    options = {}
    if settings.llm_temperature is not None:
        options["temperature"] = settings.llm_temperature

    stream = await client.chat.completions.create(
        model=settings.llm_model,
        messages=[{"role": "system", "content": system}, *messages],
        max_completion_tokens=settings.llm_max_output_tokens,
        stream=True,
        **options,
    )
    async for chunk in stream:
        if chunk.choices and (text := chunk.choices[0].delta.content):
            yield text
