"""Alembic migration environment for the Aereovia platform.

Bridges the repository-level migrations directory (database/migrations) with
the backend application:

- resolves the database URL from the application settings (DATABASE_URL in
  backend/.env; a DATABASE_URL environment variable takes precedence over
  the file, as configured by pydantic-settings);
- imports the ORM models that correspond to the tables created by the
  applied migrations, so `alembic revision --autogenerate` can diff them.

Commands are run from `backend/` (see database/migrations/README.md):

    cd backend
    alembic upgrade head
"""

import sys
from logging.config import fileConfig
from pathlib import Path

from alembic import context
from sqlalchemy import engine_from_config, pool

# Make the backend package importable no matter the current directory:
# this file lives at <repo>/database/migrations/env.py.
BACKEND_DIR = Path(__file__).resolve().parents[2] / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings  # noqa: E402
from app.database.base import Base  # noqa: E402

# Model modules registered so far (must match the applied migrations).
# As later roadmap phases activate modules (inventory, aircraft, ...), add
# their model imports here BEFORE running `alembic revision --autogenerate`.
import app.modules.users.models  # noqa: E402, F401
import app.modules.inventory.models  # noqa: E402, F401
import app.modules.requests.models  # noqa: E402, F401

config = context.config

# The connection URL always comes from the app settings (backend/.env),
# never hardcoded in alembic.ini. "%" is escaped for ini interpolation.
settings = Settings(_env_file=BACKEND_DIR / ".env")
config.set_main_option("sqlalchemy.url", settings.database_url.replace("%", "%%"))

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Emit SQL without a live database connection (`alembic ... --sql`)."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        compare_type=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations against a live database connection."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()