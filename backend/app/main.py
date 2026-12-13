"""Point d'entrée FastAPI. Lancement : uv run uvicorn app.main:app --reload"""

import asyncio
import re
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import PlainTextResponse
from starlette.types import ASGIApp, Receive, Scope, Send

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


_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")


class RejectControlCharsInPath:
    """404 pour tout chemin qui contient un caractère de contrôle (%0A, %0D…), avant le routage.

    Starlette compare les routes avec re.match et ^…$, or le $ de Python accepte un \\n final :
    /api/chat%0A arrivait sur le chat sans passer par le location = /api/chat de Nginx (et son rate limit).
    Nginx refuse déjà ces chemins (liste blanche des routes) : ceci est la seconde barrière.
    Middleware ASGI pur (pas BaseHTTPMiddleware) pour ne rien changer au streaming SSE.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and _CONTROL_CHARS.search(scope["path"]):
            await PlainTextResponse("Not Found", status_code=404)(scope, receive, send)
            return
        await self.app(scope, receive, send)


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
# Ajouté en dernier : c'est la couche la plus externe, le chemin est vérifié avant tout le reste.
app.add_middleware(RejectControlCharsInPath)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
