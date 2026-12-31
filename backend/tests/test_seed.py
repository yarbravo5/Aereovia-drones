"""Tests for the demo seed (database/seeds/seed.py).

Covers the seed acceptance criteria:
- running the seed twice does not duplicate data;
- every seeded user can authenticate with its documented password;
- the demo history: requests in every workflow state with a valid,
  complete status chain and inventory movements coherent with them;
- the ledger reconstructs every stock level from signed deltas;
- databases seeded before the demo history keep their stock levels
  (historic top-up) instead of being drained by the new dispatches.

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

from database.seeds.seed import (  # noqa: E402
    DEMO_INITIAL_STOCK,
    DEMO_LOCATIONS,
    DEMO_MEDICINES,
    DEMO_REQUESTS,
    DEMO_USERS,
    ROLE_DESCRIPTIONS,
    run_seed,
)

from app.database.base import Base  # noqa: E402
from app.domain.rules.request_flow import can_transition  # noqa: E402
from app.modules.auth.security import verify_password  # noqa: E402
from app.modules.inventory.models import (  # noqa: E402
    Inventory,
    InventoryMovement,
    Location,
    Medicine,
)
from app.modules.requests.models import (  # noqa: E402
    RequestStatusHistory,
    SupplyRequest,
)
from app.modules.users.models import Role, User  # noqa: E402

ADMIN_EMAIL = "admin@test.aereovia.local"
ADMIN_PASSWORD = "strong-admin-password-for-tests"

# Documented final levels at the origin (initial supply minus the
# historic dispatches) and totals delivered to the destination.
FINAL_ORIGIN_STOCK = {
    "MED-001": 120,
    "MED-002": 60,
    "MED-003": 45,
    "MED-004": 10,
    "MED-005": 8,
    "MED-006": 0,
}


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
    summary = run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    with session_factory() as session:
        locations = session.scalars(select(Location)).all()
        medicines = session.scalars(select(Medicine)).all()
        stock = session.scalars(select(Inventory)).all()
        movements = session.scalars(select(InventoryMovement)).all()
    assert len(locations) == 2
    assert len(medicines) == 6
    # 6 origin records (the destination inventory is Phase 8).
    assert len(stock) == 6
    # 6 initial entradas + 7 historic dispatches.
    assert len(movements) == 13
    assert len(summary["requests_created"]) == 7

    # Re-running creates nothing new (inventory demo data is create-only
    # and the history block is guarded by "no request exists").
    summary = run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    assert summary["locations_created"] == []
    assert summary["medicines_created"] == []
    assert summary["stock_created"] == []
    assert summary["requests_created"] == []
    with session_factory() as session:
        assert len(session.scalars(select(Inventory)).all()) == 6
        assert len(session.scalars(select(InventoryMovement)).all()) == 13
        assert len(session.scalars(select(SupplyRequest)).all()) == 7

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


def test_seed_creates_historical_requests_in_every_demo_state(
    session_factory,
) -> None:
    run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    with session_factory() as session:
        requests = list(
            session.scalars(select(SupplyRequest).order_by(SupplyRequest.code))
        )
        assert len(requests) == len(DEMO_REQUESTS)
        assert {r.status for r in requests} == {
            "pendiente",
            "aprobada",
            "en_transporte",
            "recibida",
            "cancelada",
        }
        for request in requests:
            assert request.destination.name == "Hospital de Nazareth"
            assert request.requester.email == "requester@aereovia.local"
            assert len(request.items) >= 1
            for item in request.items:
                assert item.quantity > 0
        by_code = {r.code: r for r in requests}
        assert by_code["SOL-2026-106"].priority == "urgent"
        assert by_code["SOL-2026-107"].status == "cancelada"


def test_seed_request_history_chains_are_valid(session_factory) -> None:
    run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    with session_factory() as session:
        requests = list(session.scalars(select(SupplyRequest)))
        for request in requests:
            history = list(
                session.scalars(
                    select(RequestStatusHistory)
                    .where(RequestStatusHistory.request_id == request.id)
                    .order_by(RequestStatusHistory.id)
                )
            )
            # Creation entry first, one audited entry per transition.
            assert history[0].from_status is None
            assert history[0].to_status == "pendiente"
            for previous, entry in zip(history, history[1:]):
                assert can_transition(previous.to_status, entry.to_status)
                assert entry.from_status == previous.to_status
            assert history[-1].to_status == request.status
            # Chronological order.
            dates = [entry.created_at for entry in history]
            assert dates == sorted(dates)
            # The cancellation carries the demo reason.
            if request.status == "cancelada":
                assert history[-1].notes is not None
            # updated_at matches the last audited transition.
            assert request.updated_at == history[-1].created_at


def test_seed_movements_coherent_with_requests(session_factory) -> None:
    run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    with session_factory() as session:
        movements = list(
            session.scalars(select(InventoryMovement))
        )
        requests = list(session.scalars(select(SupplyRequest)))
        origins = {
            record.medicine.code: record
            for record in session.scalars(select(Inventory))
            if record.location.type == "origen"
        }
        medicine_ids = {
            medicine.code: medicine.id for medicine in session.scalars(select(Medicine))
        }

        for spec in DEMO_REQUESTS:
            code: str = spec["code"]
            related = [m for m in movements if code in (m.reason or "")]
            if spec["status"] in ("pendiente", "aprobada", "cancelada"):
                # Not dispatched: the request never touched the stock.
                assert related == [], code
            else:
                # Dispatched (en_transporte or recibida): salidas only -
                # the hospital-side inventory is Phase 8 territory.
                assert len(related) == len(spec["items"]), code
                assert all(m.type == "salida" for m in related), code
                for item_code, quantity in spec["items"]:
                    salida = next(
                        m
                        for m in related
                        if m.type == "salida"
                        and m.inventory_id == origins[item_code].id
                    )
                    assert salida.quantity == -quantity, (code, item_code)

        # Every request item references a seeded medicine.
        for request in requests:
            for item in request.items:
                assert item.medicine_id in medicine_ids.values()


def test_seed_stock_matches_documented_demo_levels(session_factory) -> None:
    run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    with session_factory() as session:
        origin = session.scalar(
            select(Location).where(Location.type == "origen")
        )

        for code, final in FINAL_ORIGIN_STOCK.items():
            medicine = session.scalar(
                select(Medicine).where(Medicine.code == code)
            )
            record = session.scalar(
                select(Inventory).where(
                    Inventory.medicine_id == medicine.id,
                    Inventory.location_id == origin.id,
                )
            )
            assert record.quantity == final, code

        # Min-stock thresholds keep the demo alerts at the origin.
        medicine004 = session.scalar(
            select(Medicine).where(Medicine.code == "MED-004")
        )
        record004 = session.scalar(
            select(Inventory).where(
                Inventory.medicine_id == medicine004.id,
                Inventory.location_id == origin.id,
            )
        )
        assert record004.quantity <= record004.min_stock


def test_seed_on_preexisting_database_tops_up_instead_of_draining(
    session_factory,
) -> None:
    """Databases seeded before the demo history keep their final levels.

    The old seed created the origin records directly at the FINAL
    quantities with a single entrada; the new history must not drain
    them: a 'seed: historic top-up' entrada restores the consumed
    amount, so the ledger stays coherent and the levels unchanged.
    """
    with session_factory() as session:
        for name, location_type, description in DEMO_LOCATIONS:
            session.add(
                Location(name=name, type=location_type, description=description)
            )
        for data in DEMO_MEDICINES:
            session.add(Medicine(**data))  # type: ignore[arg-type]
        session.flush()
        # A real user for the legacy movements (FK-safe even under
        # enforced constraints); the seed users arrive below.
        legacy_role = Role(name="legacy-seed", description="Old seed actor")
        session.add(legacy_role)
        session.flush()
        legacy_user = User(
            email="legacy-seed@test.aereovia.local",
            hashed_password="not-a-real-hash",
            full_name="Legacy Seed Actor",
            role_id=legacy_role.id,
        )
        session.add(legacy_user)
        session.flush()
        origin = session.scalar(
            select(Location).where(Location.type == "origen")
        )
        for code, _initial, min_stock in DEMO_INITIAL_STOCK:
            medicine = session.scalar(
                select(Medicine).where(Medicine.code == code)
            )
            record = Inventory(
                medicine_id=medicine.id,
                location_id=origin.id,
                quantity=FINAL_ORIGIN_STOCK[code],
                min_stock=min_stock,
            )
            session.add(record)
            session.flush()
            session.add(
                InventoryMovement(
                    inventory_id=record.id,
                    user_id=legacy_user.id,
                    type="entrada",
                    quantity=FINAL_ORIGIN_STOCK[code],
                    reason="seed: initial stock",
                )
            )
        session.commit()

    summary = run_seed(session_factory, ADMIN_EMAIL, ADMIN_PASSWORD)
    assert len(summary["requests_created"]) == 7

    with session_factory() as session:
        origin = session.scalar(
            select(Location).where(Location.type == "origen")
        )
        # The pre-existing final levels are untouched.
        for code, final in FINAL_ORIGIN_STOCK.items():
            medicine = session.scalar(
                select(Medicine).where(Medicine.code == code)
            )
            record = session.scalar(
                select(Inventory).where(
                    Inventory.medicine_id == medicine.id,
                    Inventory.location_id == origin.id,
                )
            )
            assert record.quantity == final, code
        # The ledger still reconstructs every level from signed deltas.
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
        topups = session.scalars(
            select(InventoryMovement).where(
                InventoryMovement.reason == "seed: historic top-up"
            )
        )
        assert len(list(topups)) == 6