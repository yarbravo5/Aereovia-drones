# Database migrations (Alembic)

This folder will hold the Alembic migrations of the platform.

**Status (Phase 1 - prototype):** migrations are NOT generated yet. The
initial SQLAlchemy models are prepared in `backend/app/modules/*/models.py`
and `backend/app/database/`. Alembic will be initialized in Phase 2 of the
roadmap (see `docs/development/roadmap.md`).

Planned setup (Phase 2):

```bash
cd backend
alembic init database/migrations
# configure alembic.ini + env.py to read DATABASE_URL from app settings
alembic revision --autogenerate -m "initial schema"
alembic upgrade head
```

Do not store plain SQL dumps here; Alembic versions are the source of truth.