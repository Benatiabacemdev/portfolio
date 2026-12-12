"""Point d'entrée FastAPI. Lancement : uv run uvicorn app.main:app --reload"""

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.chat import router as chat_router
from app.chat_log import purge_daily, purge_old_logs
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
    # Durée de conservation des échanges enregistrés : purge au démarrage puis chaque jour.
    # Lancée même si l'enregistrement est désactivé, pour effacer les fichiers d'une période où il était actif.
    purge_old_logs(settings.chat_log_dir, settings.chat_log_retention_days)
    purge = asyncio.create_task(purge_daily(settings.chat_log_dir, settings.chat_log_retention_days))
    yield
    purge.cancel()
    await close_providers()


def configure_cors(app: FastAPI, origins: list[str]) -> None:
    """Sans origine configurée (production), aucun middleware : seule la même origine peut appeler l'API."""
    if origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=origins,
            allow_methods=["GET", "POST"],
            allow_headers=["Content-Type"],
        )


app = FastAPI(title="Portfolio chat API", docs_url=None, redoc_url=None, lifespan=lifespan)
app.include_router(chat_router)
configure_cors(app, get_settings().cors_origins)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
