# Database migrations (Alembic)

Alembic migrations for the Aereovia platform, started in Phase 2 of the
roadmap (see docs/development/roadmap.md).

## Layout

```
backend/alembic.ini                 # Alembic config (run commands from backend/)
database/migrations/env.py          # runtime bridge: DB URL + models to diff
database/migrations/script.py.mako  # template for new revisions
database/migrations/versions/       # migration scripts (source of truth)
```

`env.py` resolves the connection URL from the application settings
(`DATABASE_URL` in `backend/.env`; a `DATABASE_URL` environment variable
takes precedence, as configured by pydantic-settings) and imports the ORM
models registered so far, so `alembic revision --autogenerate` can diff
them. No credentials are stored in `alembic.ini`.

## Commands (run from `backend/`)

```powershell
cd backend
alembic upgrade head       # apply all pending migrations
alembic downgrade base     # revert ALL migrations (drops every table!)
alembic downgrade -1       # revert only the last migration
alembic current            # revision currently applied on the database
alembic history            # list of revisions
alembic upgrade head --sql # emit SQL without executing it (offline mode)
```

`alembic upgrade head` works on a clean database: it creates the tables
and the `alembic_version` bookkeeping table. `alembic downgrade base`
fully reverses the schema; every migration in this repository implements
a working `downgrade()`.

## Workflow for new migrations

1. Add or modify the ORM models under `backend/app/modules/<module>/models.py`.
2. Make sure `env.py` imports that module (models are registered per
   roadmap phase: only the modules imported there are diffed).
3. Generate the revision and REVIEW the file before applying:

```powershell
cd backend
alembic revision --autogenerate -m "short description"
alembic upgrade head
```

## Conventions

- Table names in plural English (`roles`, `users`), per the ER model
  (docs/database/entity-relationship.md).
- Constraint names follow the naming convention defined in
  `backend/app/database/base.py`.
- Every migration must be reversible: always implement `downgrade()`.

Do not store plain SQL dumps here; Alembic versions are the source of
truth. Seeds (demo data) live in `database/seeds/` and run AFTER
migrations.