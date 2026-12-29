"""Integration tests for the auth module: login and /auth/me (Phase 2).

Uses the shared in-memory fixtures from conftest.py.
"""

import datetime as dt

import jwt
from fastapi.testclient import TestClient

from app.core.config import get_settings
from conftest import (
    INACTIVE_EMAIL,
    INACTIVE_PASSWORD,
    REGULAR_EMAIL,
    REGULAR_PASSWORD,
    REGULAR_ROLE,
    auth_headers,
    login_token,
)

GENERIC_401 = "Incorrect email or password."


def _login(api_client: TestClient, email: str, password: str):
    return api_client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )


def test_login_success_returns_token(api_client: TestClient) -> None:
    response = _login(api_client, REGULAR_EMAIL, REGULAR_PASSWORD)
    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and body["access_token"]

    settings = get_settings()
    claims = jwt.decode(
        body["access_token"], settings.jwt_secret_key, algorithms=[settings.jwt_algorithm]
    )
    assert claims["sub"].isdigit()
    assert claims["user_id"] == int(claims["sub"])
    assert claims["email"] == REGULAR_EMAIL
    assert claims["role"] == REGULAR_ROLE
    assert claims["exp"] > claims["iat"] > 0


def test_login_wrong_password_returns_generic_401(api_client: TestClient) -> None:
    response = _login(api_client, REGULAR_EMAIL, "totally-wrong-password")
    assert response.status_code == 401
    assert response.json()["detail"] == GENERIC_401


def test_login_unknown_email_returns_same_generic_401(api_client: TestClient) -> None:
    wrong_email = _login(api_client, "ghost@aereovia.local", "whatever-password")
    wrong_password = _login(api_client, REGULAR_EMAIL, "totally-wrong-password")
    assert wrong_email.status_code == wrong_password.status_code == 401
    assert wrong_email.json()["detail"] == wrong_password.json()["detail"] == GENERIC_401


def test_login_inactive_user_returns_401(api_client: TestClient) -> None:
    response = _login(api_client, INACTIVE_EMAIL, INACTIVE_PASSWORD)
    assert response.status_code == 401
    assert response.json()["detail"] == GENERIC_401


def test_me_with_valid_token(api_client: TestClient) -> None:
    token = login_token(api_client, REGULAR_EMAIL, REGULAR_PASSWORD)
    response = api_client.get("/api/v1/auth/me", headers=auth_headers(token))
    assert response.status_code == 200
    body = response.json()
    assert body["email"] == REGULAR_EMAIL
    assert body["full_name"] == "Test Requester"
    assert body["role"] == REGULAR_ROLE
    assert body["is_active"] is True
    settings = get_settings()
    claims = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    assert body["id"] == claims["user_id"]
    assert "hashed_password" not in body
    assert "password" not in body


def test_me_without_token_returns_401(api_client: TestClient) -> None:
    response = api_client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_me_with_invalid_token_returns_401(api_client: TestClient) -> None:
    response = api_client.get(
        "/api/v1/auth/me", headers={"Authorization": "Bearer not-a-jwt"}
    )
    assert response.status_code == 401


def test_me_with_expired_token_returns_401(api_client: TestClient) -> None:
    settings = get_settings()
    now = dt.datetime.now(dt.UTC)
    expired = jwt.encode(
        {
            "sub": "1",
            "user_id": 1,
            "email": REGULAR_EMAIL,
            "role": REGULAR_ROLE,
            "iat": int(now.timestamp()),
            "exp": int((now - dt.timedelta(minutes=1)).timestamp()),
        },
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    response = api_client.get("/api/v1/auth/me", headers=auth_headers(expired))
    assert response.status_code == 401