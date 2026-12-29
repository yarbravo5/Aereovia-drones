"""Integration tests for the auth module: login and /auth/me (Phase 2).

Runs against an isolated in-memory SQLite database (get_db dependency
override), so the suite does not need PostgreSQL and never touches the
development database.
"""

import datetime as dt

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.database.base import Base
from app.database.session import get_db
from app.main import app
from app.modules.auth.security import hash_password
from app.modules.users.models import Role, User

ACTIVE_EMAIL = "active.tester@aereovia.local"
INACTIVE_EMAIL = "inactive.tester@aereovia.local"
PASSWORD = "correct horse battery staple"
ROLE_NAME = "tester"
GENERIC_401 = "Incorrect email or password."


@pytest.fixture()
def client() -> TestClient:
    """App client wired to a fresh in-memory database with two users."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
    )
    with TestingSession() as session:
        role = Role(name=ROLE_NAME, description="Role used by the auth tests")
        session.add(role)
        session.flush()
        session.add_all(
            [
                User(
                    email=ACTIVE_EMAIL,
                    hashed_password=hash_password(PASSWORD),
                    full_name="Active Tester",
                    role_id=role.id,
                ),
                User(
                    email=INACTIVE_EMAIL,
                    hashed_password=hash_password(PASSWORD),
                    full_name="Inactive Tester",
                    is_active=False,
                    role_id=role.id,
                ),
            ]
        )
        session.commit()

    def override_get_db():
        with TestingSession() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.pop(get_db, None)
    Base.metadata.drop_all(engine)
    engine.dispose()


def _login(client: TestClient, email: str, password: str):
    return client.post("/api/v1/auth/login", json={"email": email, "password": password})


def test_login_success_returns_token(client: TestClient) -> None:
    response = _login(client, ACTIVE_EMAIL, PASSWORD)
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
    assert claims["email"] == ACTIVE_EMAIL
    assert claims["role"] == ROLE_NAME
    assert claims["exp"] > claims["iat"] > 0


def test_login_wrong_password_returns_generic_401(client: TestClient) -> None:
    response = _login(client, ACTIVE_EMAIL, "totally-wrong-password")
    assert response.status_code == 401
    assert response.json()["detail"] == GENERIC_401


def test_login_unknown_email_returns_same_generic_401(client: TestClient) -> None:
    wrong_email = _login(client, "ghost@aereovia.local", PASSWORD)
    wrong_password = _login(client, ACTIVE_EMAIL, "totally-wrong-password")
    assert wrong_email.status_code == wrong_password.status_code == 401
    assert wrong_email.json()["detail"] == wrong_password.json()["detail"] == GENERIC_401


def test_login_inactive_user_returns_401(client: TestClient) -> None:
    response = _login(client, INACTIVE_EMAIL, PASSWORD)
    assert response.status_code == 401
    assert response.json()["detail"] == GENERIC_401


def test_me_with_valid_token(client: TestClient) -> None:
    token = _login(client, ACTIVE_EMAIL, PASSWORD).json()["access_token"]
    response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    body = response.json()
    assert body["email"] == ACTIVE_EMAIL
    assert body["full_name"] == "Active Tester"
    assert body["role"] == ROLE_NAME
    assert body["is_active"] is True
    settings = get_settings()
    claims = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    assert body["id"] == claims["user_id"]
    assert "hashed_password" not in body
    assert "password" not in body


def test_me_without_token_returns_401(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_me_with_invalid_token_returns_401(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert response.status_code == 401


def test_me_with_expired_token_returns_401(client: TestClient) -> None:
    settings = get_settings()
    now = dt.datetime.now(dt.UTC)
    expired = jwt.encode(
        {
            "sub": "1",
            "user_id": 1,
            "email": ACTIVE_EMAIL,
            "role": ROLE_NAME,
            "iat": int(now.timestamp()),
            "exp": int((now - dt.timedelta(minutes=1)).timestamp()),
        },
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )
    response = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert response.status_code == 401