r"""Idempotent demo seed for the Aereovia platform (Phase 2/3).

Creates, when missing, the five roles of the permission matrix
(app/modules/auth/permissions.py), the initial admin user, one demo
user per operational role and (Phase 3) the demo inventory: storage
locations, the medicine catalog and stock levels - including one
deliberately low and one out-of-stock level so the alerts endpoint has
something to show in demos. Demo credentials are documented in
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
from datetime import date
from pathlib import Path

from sqlalchemy import select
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

# (medicine code, location name, quantity, min_stock) -- the MED-004 and
# MED-006 levels intentionally trigger alerts (low / out of stock).
DEMO_STOCK: list[tuple[str, str, int, int]] = [
    ("MED-001", "Bodega Hospital El Tunal", 120, 30),
    ("MED-002", "Bodega Hospital El Tunal", 60, 20),
    ("MED-003", "Bodega Hospital El Tunal", 45, 15),
    ("MED-004", "Bodega Hospital El Tunal", 10, 15),
    ("MED-005", "Bodega Hospital El Tunal", 8, 5),
    ("MED-006", "Bodega Hospital El Tunal", 0, 10),
]


def run_seed(
    session_factory: Callable[[], Session],
    admin_email: str,
    admin_password: str,
) -> dict[str, object]:
    """Seed roles, users and demo inventory; safe to run any number of times.

    Returns a summary dict with roles_created, users_created,
    passwords_reset, locations_created, medicines_created,
    stock_created and generated_admin_password (set only when the admin
    had to be created without a configured password).
    """
    roles_created: list[str] = []
    users_created: list[str] = []
    passwords_reset: list[str] = []
    locations_created: list[str] = []
    medicines_created: list[str] = []
    stock_created: list[str] = []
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
        for code, location_name, quantity, min_stock in DEMO_STOCK:
            medicine = session.scalar(
                select(Medicine).where(Medicine.code == code)
            )
            location = session.scalar(
                select(Location).where(Location.name == location_name)
            )
            existing = session.scalar(
                select(Inventory).where(
                    Inventory.medicine_id == medicine.id,
                    Inventory.location_id == location.id,
                )
            )
            if existing is None:
                record = Inventory(
                    medicine_id=medicine.id,
                    location_id=location.id,
                    quantity=quantity,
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
                        quantity=quantity,
                        reason="seed: initial stock",
                    )
                )
                session.flush()
                stock_created.append(code)

        session.commit()

    return {
        "roles_created": roles_created,
        "users_created": users_created,
        "passwords_reset": passwords_reset,
        "locations_created": locations_created,
        "medicines_created": medicines_created,
        "stock_created": stock_created,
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
    ):
        print("[seed] nothing to do (already seeded).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())