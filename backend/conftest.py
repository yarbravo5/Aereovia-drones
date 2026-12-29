"""Pytest configuration and shared fixtures.

Makes the `app` package importable from the backend root and provides
fixtures that run the API against an isolated in-memory SQLite database
(get_db dependency override): tests never require PostgreSQL and never
touch the development database.
"""

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, str(Path(__file__).parent))

from app.database.base import Base  # noqa: E402
from app.database.session import get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.modules.auth.permissions import KNOWN_ROLES  # noqa: E402
from app.modules.auth.security import hash_password  # noqa: E402
from app.modules.inventory.models import Location  # noqa: E402
from app.modules.users.models import Role, User  # noqa: E402

ADMIN_EMAIL = "admin@test.aereovia.local"
ADMIN_PASSWORD = "admin-secret-password"
ADMIN_ROLE = "admin"

REGULAR_EMAIL = "requester@test.aereovia.local"
REGULAR_PASSWORD = "requester-secret-password"
REGULAR_ROLE = "requester"

INACTIVE_EMAIL = "inactive@test.aereovia.local"
INACTIVE_PASSWORD = "inactive-secret-password"

WAREHOUSE_EMAIL = "keeper@test.aereovia.local"
WAREHOUSE_PASSWORD = "keeper-secret-password"
WAREHOUSE_ROLE = "warehouse_keeper"


@pytest.fixture()
def api_client() -> TestClient:
    """App client wired to a fresh in-memory DB seeded with roles/users."""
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
        roles = {
            name: Role(name=name, description=f"Role used by tests ({name})")
            for name in KNOWN_ROLES
        }
        session.add_all(roles.values())
        session.flush()
        session.add_all(
            [
                User(
                    email=ADMIN_EMAIL,
                    hashed_password=hash_password(ADMIN_PASSWORD),
                    full_name="Test Admin",
                    role_id=roles[ADMIN_ROLE].id,
                ),
                User(
                    email=REGULAR_EMAIL,
                    hashed_password=hash_password(REGULAR_PASSWORD),
                    full_name="Test Requester",
                    role_id=roles[REGULAR_ROLE].id,
                ),
                User(
                    email=INACTIVE_EMAIL,
                    hashed_password=hash_password(INACTIVE_PASSWORD),
                    full_name="Test Inactive",
                    is_active=False,
                    role_id=roles[REGULAR_ROLE].id,
                ),
                User(
                    email=WAREHOUSE_EMAIL,
                    hashed_password=hash_password(WAREHOUSE_PASSWORD),
                    full_name="Test Warehouse Keeper",
                    role_id=roles[WAREHOUSE_ROLE].id,
                ),
            ]
        )
        session.add_all(
            [
                Location(
                    name="Bodega Test Origen",
                    type="origen",
                    description="Warehouse used by the inventory tests",
                ),
                Location(
                    name="Hospital Test Destino",
                    type="destino",
                    description="Destination used by the inventory tests",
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


def login_token(client: TestClient, email: str, password: str) -> str:
    """Login helper that returns the raw access token (asserts 200)."""
    response = client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


@pytest.fixture()
def admin_token(api_client: TestClient) -> str:
    """Valid JWT for the seeded admin user."""
    return login_token(api_client, ADMIN_EMAIL, ADMIN_PASSWORD)


@pytest.fixture()
def regular_token(api_client: TestClient) -> str:
    """Valid JWT for the seeded (non-admin) user."""
    return login_token(api_client, REGULAR_EMAIL, REGULAR_PASSWORD)


@pytest.fixture()
def keeper_token(api_client: TestClient) -> str:
    """Valid JWT for the seeded warehouse keeper (inventory write access)."""
    return login_token(api_client, WAREHOUSE_EMAIL, WAREHOUSE_PASSWORD)


def auth_headers(token: str) -> dict[str, str]:
    """Bearer headers helper for authenticated requests."""
    return {"Authorization": f"Bearer {token}"}