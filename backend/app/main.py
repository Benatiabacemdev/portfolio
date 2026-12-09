"""Point d'entrée FastAPI. Lancement : uv run uvicorn app.main:app --reload"""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.chat import router as chat_router
from app.config import get_settings
from app.prompt import load_system_prompts


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Lu une seule fois au démarrage : les requêtes ne touchent jamais au disque.
    app.state.system_prompts = load_system_prompts(get_settings())
    yield


app = FastAPI(title="Portfolio chat API", docs_url=None, redoc_url=None, lifespan=lifespan)
app.include_router(chat_router)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
