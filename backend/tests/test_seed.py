"""Tests for the demo seed (database/seeds/seed.py).

Covers the seed acceptance criteria:
- running the seed twice does not duplicate data;
- every seeded user can authenticate with its documented password.

The seed module is imported from the repository root (namespace
package); it bootstraps the backend path on its own.
"""

import sys
from pathlib import Path

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT))

from database.seeds.seed import DEMO_USERS, ROLE_DESCRIPTIONS, run_seed  # noqa: E402

from app.database.base import Base  # noqa: E402
from app.modules.auth.security import verify_password  # noqa: E402
from app.modules.inventory.models import (  # noqa: E402
    Inventory,
    InventoryMovement,
    Location,
    Medicine,
)
from app.modules.users.models import Role, User  # noqa: E402

ADMIN_EMAIL = "admin@test.aereovia.local"
ADMIN_PASSWORD = "strong-admin-password-for-tests"


@pytest.fixture()
def session_factory():
    """In-memory SQLite session factory with the schema in place."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield sessionmaker(
        bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
    )
    engine.dispose()


def _users(factory) -> list[User]:
    with factory() as session:
        return list(session.scalars(select(User).order_by(User.id)))


def _roles(factory) -> list[Role]:
    with factory() as session:
        return list(session.scalars(select(Role).order_by(Role.id)))


def test_seed_creates_all_roles_and_users(session_factory) -> None:
    summary = run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)

    assert set(summary["roles_created"]) == set(ROLE_DESCRIPTIONS)
    assert ADMIN_EMAIL in summary["users_created"]
    assert {user[0] for user in DEMO_USERS} <= set(summary["users_created"])

    assert len(_roles(session_factory)) == 5
    users = _users(session_factory)
    assert len(users) == 1 + len(DEMO_USERS)
    assert summary["generated_admin_password"] is None


def test_seed_twice_does_not_duplicate_data(session_factory) -> None:
    run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    first_users = [(u.id, u.email) for u in _users(session_factory)]
    first_roles = [(r.id, r.name) for r in _roles(session_factory)]

    summary = run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)

    assert summary["roles_created"] == []
    assert summary["users_created"] == []
    assert [(u.id, u.email) for u in _users(session_factory)] == first_users
    assert [(r.id, r.name) for r in _roles(session_factory)] == first_roles


def test_seeded_users_can_authenticate_with_documented_passwords(
    session_factory,
) -> None:
    run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    with session_factory() as session:
        users = {user.email: user for user in session.scalars(select(User))}

    for email, _full_name, _role, password in DEMO_USERS:
        assert verify_password(password, users[email].hashed_password), email
    assert verify_password(ADMIN_PASSWORD, users[ADMIN_EMAIL].hashed_password)


def test_seed_generates_admin_password_when_unset(session_factory) -> None:
    first = run_seed(session_factory, ADMIN_EMAIL, "")
    generated = first["generated_admin_password"]
    assert isinstance(generated, str) and len(generated) >= 20
    with session_factory() as session:
        admin = session.scalar(select(User).where(User.email == ADMIN_EMAIL))
        assert verify_password(generated, admin.hashed_password)

    # Re-running without a configured password must NOT overwrite it:
    # the one-time random value is not stored anywhere else.
    second = run_seed(session_factory, ADMIN_EMAIL, "")
    assert second["generated_admin_password"] is None
    assert ADMIN_EMAIL not in second["passwords_reset"]
    with session_factory() as session:
        admin = session.scalar(select(User).where(User.email == ADMIN_EMAIL))
        assert verify_password(generated, admin.hashed_password)


def test_seed_refreshes_demo_passwords_on_rerun(session_factory) -> None:
    email, _full_name, _role, password = DEMO_USERS[0]
    run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)

    # Tamper with the stored hash to prove that re-running repairs it.
    with session_factory() as session:
        user = session.scalar(select(User).where(User.email == email))
        user.hashed_password = "not-a-valid-bcrypt-hash"
        session.commit()

    run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    with session_factory() as session:
        user = session.scalar(select(User).where(User.email == email))
        assert verify_password(password, user.hashed_password)

def test_seed_creates_demo_inventory_data(session_factory) -> None:
    run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    with session_factory() as session:
        locations = session.scalars(select(Location)).all()
        medicines = session.scalars(select(Medicine)).all()
        stock = session.scalars(select(Inventory)).all()
        movements = session.scalars(select(InventoryMovement)).all()
    assert len(locations) == 2
    assert len(medicines) == 6
    assert len(stock) == 6
    assert len(movements) == 6

    # Re-running creates nothing new (inventory demo data is create-only).
    summary = run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    assert summary["locations_created"] == []
    assert summary["medicines_created"] == []
    assert summary["stock_created"] == []
    with session_factory() as session:
        assert len(session.scalars(select(InventoryMovement)).all()) == 6

    # The ledger reconstructs every seeded stock level from signed deltas.
    with session_factory() as session:
        for record in session.scalars(select(Inventory)):
            total = sum(
                entry.quantity
                for entry in session.scalars(
                    select(InventoryMovement).where(
                        InventoryMovement.inventory_id == record.id
                    )
                )
            )
            assert total == record.quantity