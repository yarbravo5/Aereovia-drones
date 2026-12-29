"""Smoke tests: application startup, health endpoints and protected stubs."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_info() -> None:
    response = client.get("/")
    assert response.status_code == 200
    body = response.json()
    assert body["service"] == "Aereovia API"
    assert body["simulation_only"] == "true"


def test_root_health() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["simulation_only"] is True


def test_api_v1_health() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_module_stub_returns_501_for_authenticated_call(
    api_client, admin_token
) -> None:
    response = api_client.get(
        "/api/v1/inventory/", headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert response.status_code == 501
    assert "not implemented" in response.json()["detail"]


def test_openapi_schema_available() -> None:
    response = client.get("/openapi.json")
    assert response.status_code == 200
    assert "/api/v1/health" in response.json()["paths"]