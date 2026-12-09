"""Point d'entrée FastAPI. Lancement : uv run uvicorn app.main:app --reload"""

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.chat import router as chat_router
from app.config import get_settings
from app.llm import close_providers
from app.prompt import load_system_prompts


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Lu une seule fois au démarrage : les requêtes ne touchent jamais au disque.
    settings = get_settings()
    app.state.system_prompts = load_system_prompts(settings)
    # Un seul worker uvicorn : ce sémaphore limite donc bien les appels LLM simultanés de tout le backend.
    app.state.llm_semaphore = asyncio.Semaphore(settings.llm_max_concurrency)
    yield
    await close_providers()


app = FastAPI(title="Portfolio chat API", docs_url=None, redoc_url=None, lifespan=lifespan)
app.include_router(chat_router)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
