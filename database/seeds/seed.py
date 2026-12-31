r"""Idempotent demo seed for the Aereovia platform (Phase 2/3).

Creates, when missing, the five roles of the permission matrix
(app/modules/auth/permissions.py), the initial admin user, one demo
user per operational role and (Phase 3) the demo inventory: storage
locations, the medicine catalog and stock levels - including one
deliberately low and one out-of-stock level so the alerts endpoint has
something to show in demos, plus (Phase 4) the demo history:
historical supply requests in the five resting workflow states with
status chain and ledger-coherent inventory movements, so the dashboard
metrics start populated. Demo credentials are documented in
database/seeds/README.md; the admin password is NEVER stored in the
repository: it comes from SEED_ADMIN_PASSWORD in backend/.env (or a
one-time random value printed by this script).

Idempotency rules:

- Everything is looked up by natural key (role name / user email /
  location name / medicine code / medicine+location pair), so running
  the seed twice does NOT duplicate data.
- Re-running refreshes the password of seeded users to their canonical
  value (reproducible demo state); other attributes of existing users
  (name, role, is_active) are left untouched, so the admin API stays
  the source of truth for them. Inventory demo data is never modified
  once created (stock changes go through the audited movements API).
- The admin password is only refreshed when SEED_ADMIN_PASSWORD is set:
  a one-time random value must never overwrite an existing password.

Run from the repository root with the backend venv:

    backend\.venv\Scripts\python database\seeds\seed.py

DEMO data only: the platform is a simulation and these accounts must
never be used outside local development.
"""

import secrets
import sys
from collections.abc import Callable
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

# Make the backend package importable: this file lives at
# <repo>/database/seeds/seed.py.
BACKEND_DIR = Path(__file__).resolve().parents[2] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings  # noqa: E402
from app.database.session import SessionLocal  # noqa: E402
from app.modules.auth.permissions import (  # noqa: E402
    ADMIN_ROLE,
    AUDITOR_ROLE,
    PLANNER_ROLE,
    REQUESTER_ROLE,
    WAREHOUSE_KEEPER_ROLE,
)
from app.modules.auth.security import hash_password  # noqa: E402
from app.modules.inventory.models import (  # noqa: E402
    Inventory,
    InventoryMovement,
    Location,
    Medicine,
)
from app.modules.requests.models import (  # noqa: E402
    RequestItem,
    RequestStatusHistory,
    SupplyRequest,
)
from app.modules.users.models import Role, User  # noqa: E402

# Physical role name -> description (ER model, docs/database/entity-relationship.md).
ROLE_DESCRIPTIONS: dict[str, str] = {
    ADMIN_ROLE: "Administrador: acceso total a la plataforma",
    PLANNER_ROLE: "Planificador: planifica misiones y solicitudes",
    WAREHOUSE_KEEPER_ROLE: "Almacenista: gestiona el inventario",
    AUDITOR_ROLE: "Auditor: revisa operaciones y reportes",
    REQUESTER_ROLE: "Solicitante: crea solicitudes de abastecimiento",
}

# (email, full name, role, password) -- DEMO credentials, local dev only.
DEMO_USERS: list[tuple[str, str, str, str]] = [
    (
        "planner@aereovia.local",
        "Planificador Demo",
        PLANNER_ROLE,
        "planner-demo-2026",
    ),
    (
        "warehouse@aereovia.local",
        "Almacenista Demo",
        WAREHOUSE_KEEPER_ROLE,
        "almacenista-demo-2026",
    ),
    (
        "auditor@aereovia.local",
        "Auditor Demo",
        AUDITOR_ROLE,
        "auditor-demo-2026",
    ),
    (
        "requester@aereovia.local",
        "Solicitante Demo",
        REQUESTER_ROLE,
        "solicitante-demo-2026",
    ),
]

# Demo inventory (Phase 3): ER values for location types are
# origen / destino / intermedio.
DEMO_LOCATIONS: list[tuple[str, str, str]] = [
    (
        "Bodega Hospital El Tunal",
        "origen",
        "Bodega de abastecimiento origen del escenario simulado",
    ),
    (
        "Hospital de Nazareth",
        "destino",
        "Punto de entrega de medicamentos (Sumapaz)",
    ),
]

DEMO_MEDICINES: list[dict[str, object]] = [
    {
        "code": "MED-001",
        "name": "Paracetamol 500 mg",
        "category": "Analg\u00e9sico",
        "presentation": "Caja x 100 tabletas",
        "unit": "caja",
        "unit_weight_kg": 0.12,
        "expiry_date": date(2027, 6, 30),
        "supplier": "Genfar",
        "storage": "ambient",
    },
    {
        "code": "MED-002",
        "name": "Ibuprofeno 400 mg",
        "category": "Antiinflamatorio",
        "presentation": "Caja x 50 tabletas",
        "unit": "caja",
        "unit_weight_kg": 0.08,
        "expiry_date": date(2027, 3, 31),
        "supplier": "MK",
        "storage": "ambient",
    },
    {
        "code": "MED-003",
        "name": "Suero oral de rehidrataci\u00f3n (SRO)",
        "category": "Rehidrataci\u00f3n",
        "presentation": "Caja x 30 sobres",
        "unit": "caja",
        "unit_weight_kg": 0.45,
        "expiry_date": date(2027, 9, 30),
        "supplier": "Nutricol",
        "storage": "ambient",
    },
    {
        "code": "MED-004",
        "name": "Amoxicilina 500 mg",
        "category": "Antibi\u00f3tico",
        "presentation": "Frasco x 30 c\u00e1psulas",
        "unit": "frasco",
        "unit_weight_kg": 0.06,
        "expiry_date": date(2027, 1, 31),
        "supplier": "Vitalis",
        "storage": "ambient",
    },
    {
        "code": "MED-005",
        "name": "Insulina glargina 100 UI/ml",
        "category": "Antidiab\u00e9tico",
        "presentation": "Caja x 5 plumas",
        "unit": "caja",
        "unit_weight_kg": 0.25,
        "expiry_date": date(2027, 5, 31),
        "supplier": "Eli Lilly",
        "storage": "cold",
    },
    {
        "code": "MED-006",
        "name": "Suero fisiol\u00f3gico 0.9% 500 ml",
        "category": "Rehidrataci\u00f3n",
        "presentation": "Bolsa x 500 ml",
        "unit": "bolsa",
        "unit_weight_kg": 0.55,
        "expiry_date": date(2027, 8, 31),
        "supplier": "Baxter",
        "storage": "ambient",
    },
]

# Origin warehouse and destination hospital of the demo scenario.
# Derived from DEMO_LOCATIONS so the names live in a single place.
ORIGIN_LOCATION_NAME = DEMO_LOCATIONS[0][0]
DESTINATION_LOCATION_NAME = DEMO_LOCATIONS[1][0]

# Fictional moment of the initial supply (before the demo history).
SEED_INITIAL_STOCK_AT = datetime(2026, 10, 15, 8, 0, tzinfo=timezone.utc)

# (medicine code, initial supply, min_stock) at the origin warehouse:
# the initial supply minus the historic dispatches below equals the
# documented final level (asserted in backend/tests/test_seed.py::
# FINAL_ORIGIN_STOCK), so the ledger reconstructs every stock and
# the demo alerts stay (MED-004 low, MED-006 out of stock).
DEMO_INITIAL_STOCK: list[tuple[str, int, int]] = [
    ("MED-001", 200, 30),
    ("MED-002", 100, 20),
    ("MED-003", 60, 15),
    ("MED-004", 30, 15),
    ("MED-005", 12, 5),
    ("MED-006", 20, 10),
]

# Status chain per final state, following the backend state machine
# (app/domain/rules/request_flow.py): every non-terminal state may move
# to cancelada; SOL-2026-107 is cancelled from "aprobada".
STATUS_CHAIN: dict[str, tuple[str, ...]] = {
    "pendiente": ("pendiente",),
    "aprobada": ("pendiente", "aprobada"),
    "en_transporte": (
        "pendiente",
        "aprobada",
        "en_planificacion",
        "en_transporte",
    ),
    "recibida": (
        "pendiente",
        "aprobada",
        "en_planificacion",
        "en_transporte",
        "recibida",
    ),
    "cancelada": ("pendiente", "aprobada", "cancelada"),
}

# Role that owns each transition (backend permission matrix).
STEP_ACTORS: dict[str, str] = {
    "pendiente": REQUESTER_ROLE,
    "aprobada": PLANNER_ROLE,
    "en_planificacion": PLANNER_ROLE,
    "en_transporte": WAREHOUSE_KEEPER_ROLE,
    "recibida": WAREHOUSE_KEEPER_ROLE,
    "cancelada": REQUESTER_ROLE,
}

# Final states whose requests left the origin warehouse (the seed
# consumes origin stock for them; destination inventory updates are
# Phase 8 - reception - territory).
DISPATCHED_STATUSES = ("en_transporte", "recibida")

CANCELLATION_NOTE = "Cancelada por la sede solicitante: cambio de prioridades."

# Historical supply requests (fictional Nov-Dec 2026 operation). The
# quantities consumed by the dispatched/received requests are exactly
# the DEMO_INITIAL_STOCK deltas, keeping the ledger coherent.
DEMO_REQUESTS: list[dict[str, object]] = [
    {
        "code": "SOL-2026-101",
        "items": (("MED-001", 40), ("MED-003", 15)),
        "priority": "high",
        "notes": "Pedido programado de noviembre (UCI).",
        "status": "recibida",
        "created_at": datetime(2026, 11, 3, 9, 30, tzinfo=timezone.utc),
    },
    {
        "code": "SOL-2026-102",
        "items": (("MED-002", 40), ("MED-005", 4)),
        "priority": "medium",
        "notes": "Reposici\u00f3n de stock mensual.",
        "status": "recibida",
        "created_at": datetime(2026, 11, 10, 10, 0, tzinfo=timezone.utc),
    },
    {
        "code": "SOL-2026-103",
        "items": (("MED-004", 20), ("MED-006", 20)),
        "priority": "urgent",
        "notes": "Escasez reportada de antibi\u00f3ticos.",
        "status": "recibida",
        "created_at": datetime(2026, 11, 17, 8, 45, tzinfo=timezone.utc),
    },
    {
        "code": "SOL-2026-104",
        "items": (("MED-001", 40),),
        "priority": "high",
        "notes": "Despacho en curso hacia Sumapaz.",
        "status": "en_transporte",
        "created_at": datetime(2026, 12, 22, 9, 0, tzinfo=timezone.utc),
    },
    {
        "code": "SOL-2026-105",
        "items": (("MED-001", 20), ("MED-002", 10)),
        "priority": "medium",
        "notes": "Pedido de cierre de mes.",
        "status": "aprobada",
        "created_at": datetime(2026, 12, 29, 11, 15, tzinfo=timezone.utc),
    },
    {
        "code": "SOL-2026-106",
        "items": (("MED-004", 10), ("MED-006", 15)),
        "priority": "urgent",
        "notes": "Urgencia: referencias en alerta de stock.",
        "status": "pendiente",
        "created_at": datetime(2026, 12, 30, 16, 20, tzinfo=timezone.utc),
    },
    {
        "code": "SOL-2026-107",
        "items": (("MED-002", 10),),
        "priority": "low",
        "notes": "Solicitud eventual de fin de semana.",
        "status": "cancelada",
        "created_at": datetime(2026, 11, 24, 14, 0, tzinfo=timezone.utc),
    },
]


def _dispatch_totals() -> dict[str, int]:
    """Total historic dispatch per medicine (only requests that left the warehouse)."""
    totals: dict[str, int] = {}
    for spec in DEMO_REQUESTS:
        if spec["status"] not in DISPATCHED_STATUSES:
            continue
        for code, quantity in spec["items"]:
            totals[code] = totals.get(code, 0) + quantity
    return totals


def run_seed(
    session_factory: Callable[[], Session],
    admin_email: str,
    admin_password: str,
) -> dict[str, object]:
    """Seed roles, users and demo inventory; safe to run any number of times.

    Returns a summary dict with roles_created, users_created,
    passwords_reset, locations_created, medicines_created,
    stock_created, requests_created and generated_admin_password (set
    only when the admin
    had to be created without a configured password).
    """
    roles_created: list[str] = []
    users_created: list[str] = []
    passwords_reset: list[str] = []
    locations_created: list[str] = []
    medicines_created: list[str] = []
    stock_created: list[str] = []
    requests_created: list[str] = []
    generated_admin_password: str | None = None

    with session_factory() as session:
        # --- roles: create only, never modify existing rows ---
        for name, description in ROLE_DESCRIPTIONS.items():
            if session.scalar(select(Role).where(Role.name == name)) is None:
                session.add(Role(name=name, description=description))
                session.flush()
                roles_created.append(name)

        # --- admin: password from the environment, never in the repo ---
        admin = session.scalar(select(User).where(User.email == admin_email))
        if admin is None:
            password = admin_password
            if not password:
                # No SEED_ADMIN_PASSWORD configured: generate a strong
                # one-time value and report it (it is not stored anywhere).
                password = secrets.token_urlsafe(18)
                generated_admin_password = password
            role = session.scalar(select(Role).where(Role.name == ADMIN_ROLE))
            session.add(
                User(
                    email=admin_email,
                    hashed_password=hash_password(password),
                    full_name="Administrador Inicial",
                    role_id=role.id,
                )
            )
            session.flush()
            users_created.append(admin_email)
        elif admin_password:
            # Deterministic source configured: keep the admin in sync
            # with backend/.env on every run.
            admin.hashed_password = hash_password(admin_password)
            session.flush()
            passwords_reset.append(admin_email)

        # --- demo users: documented credentials, reproducible state ---
        for email, full_name, role_name, password in DEMO_USERS:
            user = session.scalar(select(User).where(User.email == email))
            if user is None:
                role = session.scalar(select(Role).where(Role.name == role_name))
                session.add(
                    User(
                        email=email,
                        hashed_password=hash_password(password),
                        full_name=full_name,
                        role_id=role.id,
                    )
                )
                session.flush()
                users_created.append(email)
            else:
                user.hashed_password = hash_password(password)
                session.flush()
                passwords_reset.append(email)

        # --- demo inventory (Phase 3): create only, never modify ---
        for name, location_type, description in DEMO_LOCATIONS:
            if session.scalar(select(Location).where(Location.name == name)) is None:
                session.add(
                    Location(name=name, type=location_type, description=description)
                )
                session.flush()
                locations_created.append(name)

        for data in DEMO_MEDICINES:
            if (
                session.scalar(select(Medicine).where(Medicine.code == data["code"]))
                is None
            ):
                session.add(Medicine(**data))  # type: ignore[arg-type]
                session.flush()
                medicines_created.append(str(data["code"]))

        admin_user = session.scalar(select(User).where(User.email == admin_email))

        # --- demo inventory (Phase 3, ledger-coherent since the demo
        # history): the origin starts with an initial supply movement;
        # the historical requests below consume it through audited
        # movements, so every level stays reconstructible from the
        # ledger and the final levels keep the demo alerts (MED-004
        # low, MED-006 out of stock).
        origin = session.scalar(
            select(Location).where(Location.name == ORIGIN_LOCATION_NAME)
        )
        destination = session.scalar(
            select(Location).where(Location.name == DESTINATION_LOCATION_NAME)
        )
        origin_inventory: dict[str, Inventory] = {}
        preexisting_origin: set[str] = set()
        for code, initial, min_stock in DEMO_INITIAL_STOCK:
            medicine = session.scalar(
                select(Medicine).where(Medicine.code == code)
            )
            record = session.scalar(
                select(Inventory).where(
                    Inventory.medicine_id == medicine.id,
                    Inventory.location_id == origin.id,
                )
            )
            if record is None:
                record = Inventory(
                    medicine_id=medicine.id,
                    location_id=origin.id,
                    quantity=0,
                    min_stock=min_stock,
                )
                session.add(record)
                session.flush()
                # The seed registers the initial entrada so the ledger
                # starts in sync with the stock (actor: the admin).
                session.add(
                    InventoryMovement(
                        inventory_id=record.id,
                        user_id=admin_user.id,
                        type="entrada",
                        quantity=initial,
                        reason="seed: initial stock",
                        created_at=SEED_INITIAL_STOCK_AT,
                    )
                )
                record.quantity += initial
                stock_created.append(code)
            else:
                # Databases seeded before the demo history keep their
                # records: flagged so the historical block tops them up
                # instead of draining them (see below).
                preexisting_origin.add(code)
            origin_inventory[code] = record

        # --- historical supply requests (Phase 4 demo data) ---
        # Guarded by "no request exists": a second seed run is a no-op
        # and user-created requests are never touched.
        has_requests = session.scalar(select(SupplyRequest).limit(1)) is not None
        if not has_requests:
            actors = {
                REQUESTER_ROLE: session.scalar(
                    select(User)
                    .join(Role, User.role_id == Role.id)
                    .where(Role.name == REQUESTER_ROLE)
                ),
                PLANNER_ROLE: session.scalar(
                    select(User)
                    .join(Role, User.role_id == Role.id)
                    .where(Role.name == PLANNER_ROLE)
                ),
                WAREHOUSE_KEEPER_ROLE: session.scalar(
                    select(User)
                    .join(Role, User.role_id == Role.id)
                    .where(Role.name == WAREHOUSE_KEEPER_ROLE)
                ),
            }

            missing_actors = [
                role for role, user in actors.items() if user is None
            ]
            if missing_actors:
                raise RuntimeError(
                    "Demo users for roles "
                    f"{missing_actors} were not found; the demo history needs "
                    "the seeded users to hold their documented roles."
                )
            # Databases seeded before the demo history already hold the
            # FINAL stock levels: top up the pre-existing origin records
            # so the historical dispatches do not drain them below the
            # documented demo state.
            for code, amount in _dispatch_totals().items():
                if code not in preexisting_origin or amount == 0:
                    continue
                record = origin_inventory[code]
                # Date the top-up after the last movement of the record:
                # pre-existing (old-seed) entradas carry the real seed
                # time, so the compensating entrada must not predate the
                # stock it replenishes (the backdated dispatches are still
                # older - documented limitation of the legacy path).
                last_at = session.scalar(
                    select(func.max(InventoryMovement.created_at)).where(
                        InventoryMovement.inventory_id == record.id
                    )
                )
                topup_at = (last_at or SEED_INITIAL_STOCK_AT) + timedelta(hours=1)
                session.add(
                    InventoryMovement(
                        inventory_id=record.id,
                        user_id=actors[WAREHOUSE_KEEPER_ROLE].id,
                        type="entrada",
                        quantity=amount,
                        reason="seed: historic top-up",
                        created_at=topup_at,
                    )
                )
                record.quantity += amount

            for spec in DEMO_REQUESTS:
                chain = STATUS_CHAIN[spec["status"]]
                request = SupplyRequest(
                    code=spec["code"],
                    requester_id=actors[REQUESTER_ROLE].id,
                    destination_id=destination.id,
                    priority=spec["priority"],
                    status=spec["status"],
                    notes=spec["notes"],
                    created_at=spec["created_at"],
                    updated_at=spec["created_at"] + timedelta(days=len(chain) - 1),
                )
                request.items = [
                    RequestItem(
                        medicine_id=session.scalar(
                            select(Medicine).where(Medicine.code == code)
                        ).id,
                        quantity=quantity,
                    )
                    for code, quantity in spec["items"]
                ]
                session.add(request)
                session.flush()

                # Audited status chain: one entry per step, one day
                # apart, with the role that owns the transition in the
                # permission matrix.
                for step, to_status in enumerate(chain):
                    session.add(
                        RequestStatusHistory(
                            request_id=request.id,
                            from_status=None if step == 0 else chain[step - 1],
                            to_status=to_status,
                            user_id=actors[STEP_ACTORS[to_status]].id,
                            notes=(
                                CANCELLATION_NOTE
                                if to_status == "cancelada"
                                else None
                            ),
                            created_at=spec["created_at"] + timedelta(days=step),
                        )
                    )

                # Inventory movements coherent with the request state:
                # dispatched requests left the origin warehouse (the
                # hospital-side inventory is Phase 8 - reception).
                # Pending/approved/cancelled requests consumed nothing.
                if spec["status"] in DISPATCHED_STATUSES:
                    dispatched_at = spec["created_at"] + timedelta(
                        days=chain.index("en_transporte")
                    )
                    for code, quantity in spec["items"]:
                        record = origin_inventory[code]
                        session.add(
                            InventoryMovement(
                                inventory_id=record.id,
                                user_id=actors[WAREHOUSE_KEEPER_ROLE].id,
                                type="salida",
                                quantity=-quantity,
                                reason=f"seed: dispatch {spec['code']}",
                                created_at=dispatched_at,
                            )
                        )
                        record.quantity -= quantity

                requests_created.append(spec["code"])

        session.commit()

    return {
        "roles_created": roles_created,
        "users_created": users_created,
        "passwords_reset": passwords_reset,
        "locations_created": locations_created,
        "medicines_created": medicines_created,
        "stock_created": stock_created,
        "requests_created": requests_created,
        "generated_admin_password": generated_admin_password,
    }


def main() -> int:
    """Run the seed against the configured database."""
    settings = Settings(_env_file=BACKEND_DIR / ".env")
    try:
        summary = run_seed(
            SessionLocal, settings.seed_admin_email, settings.seed_admin_password
        )
    except OperationalError as error:
        print(f"[seed] database error: {str(error).splitlines()[0]}")
        print("[seed] hint: apply the migrations first")
        print("[seed]       cd backend && alembic upgrade head")
        return 1

    print("[seed] done.")
    if summary["roles_created"]:
        print(f"[seed] roles created: {', '.join(summary['roles_created'])}")
    if summary["users_created"]:
        print(f"[seed] users created: {', '.join(summary['users_created'])}")
    if summary["passwords_reset"]:
        print(
            "[seed] passwords refreshed (canonical seed values): "
            f"{', '.join(summary['passwords_reset'])}"
        )
    if summary["locations_created"]:
        print(f"[seed] locations created: {', '.join(summary['locations_created'])}")
    if summary["medicines_created"]:
        print(f"[seed] medicines created: {', '.join(summary['medicines_created'])}")
    if summary["stock_created"]:
        print(f"[seed] stock created: {', '.join(summary['stock_created'])}")
    if summary["requests_created"]:
        print(f"[seed] requests created: {', '.join(summary['requests_created'])}")
    generated = summary["generated_admin_password"]
    if generated:
        print(f"[seed] admin created ({settings.seed_admin_email}) with generated password:")
        print(f"[seed]   {generated}")
        print("[seed]   STORE IT NOW (team vault / backend/.env as SEED_ADMIN_PASSWORD);")
        print("[seed]   it is not saved anywhere and will not be shown again.")
    if not (
        summary["roles_created"]
        or summary["users_created"]
        or summary["passwords_reset"]
        or summary["locations_created"]
        or summary["medicines_created"]
        or summary["stock_created"]
        or summary["requests_created"]
    ):
        print("[seed] nothing to do (already seeded).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())