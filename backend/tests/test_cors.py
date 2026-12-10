"""CORS : désactivé par défaut (en production, Nginx sert le site et l'API sur la même origine).

Activé seulement en développement via CORS_ORIGINS (next dev sur :3000, uvicorn sur :8000).
"""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.main import configure_cors

DEV_ORIGIN = "http://localhost:3000"


def make_app(origins: list[str]) -> TestClient:
    app = FastAPI()

    @app.post("/api/chat")
    async def chat() -> dict[str, str]:
        return {"ok": "yes"}

    configure_cors(app, origins)
    return TestClient(app)


def preflight(client: TestClient, origin: str):
    return client.options(
        "/api/chat",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )


def test_no_cors_by_default():
    client = make_app([])
    response = client.post("/api/chat", headers={"Origin": DEV_ORIGIN})
    assert "access-control-allow-origin" not in response.headers
    assert "access-control-allow-origin" not in preflight(client, DEV_ORIGIN).headers


def test_configured_origin_is_allowed():
    client = make_app([DEV_ORIGIN])
    response = preflight(client, DEV_ORIGIN)
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == DEV_ORIGIN
    assert "POST" in response.headers["access-control-allow-methods"]
    assert "access-control-allow-credentials" not in response.headers


def test_other_origin_is_refused():
    client = make_app([DEV_ORIGIN])
    response = preflight(client, "https://evil.example")
    assert "access-control-allow-origin" not in response.headers
