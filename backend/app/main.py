"""Point d'entrée FastAPI. Lancement : uv run uvicorn app.main:app --reload"""

from fastapi import FastAPI

app = FastAPI(title="Portfolio chat API", docs_url=None, redoc_url=None)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
