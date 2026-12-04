"""First tests: the API starts, answers on /api/sante, serves Swagger and allows the Angular origin."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_sante_repond_ok():
    reponse = client.get("/api/sante")
    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "ok"


def test_swagger_est_servi_sur_slash_swagger():
    assert client.get("/swagger").status_code == 200
    schema = client.get("/openapi.json").json()
    assert "/api/sante" in schema["paths"]


def test_cors_autorise_angular():
    reponse = client.get("/api/sante", headers={"Origin": "http://localhost:4200"})
    assert reponse.headers["access-control-allow-origin"] == "http://localhost:4200"


def test_cors_refuse_une_autre_origine():
    reponse = client.get("/api/sante", headers={"Origin": "http://example.com"})
    assert "access-control-allow-origin" not in reponse.headers
