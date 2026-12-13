from fastapi.testclient import TestClient

from app.main import app


def test_health_repond_ok():
    response = TestClient(app).get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_un_chemin_avec_un_caractere_de_controle_est_refuse():
    # /api/chat%0A échappait au rate limit de Nginx (location = /api/chat), puis Starlette l'acceptait
    # comme /api/chat (le $ des regex Python tolère un \n final). Le backend le refuse lui aussi.
    client = TestClient(app)
    for path in ["/api/chat%0A", "/api/chat%0D", "/api/health%0A"]:
        assert client.post(path, json={"lang": "fr", "messages": []}).status_code == 404
        assert client.get(path).status_code == 404
