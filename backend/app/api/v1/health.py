"""Health check endpoints."""

from datetime import UTC, datetime

from fastapi import APIRouter

from app.common.schemas import HealthResponse
from app.core.config import get_settings

router = APIRouter(tags=["health"])
settings = get_settings()


@router.get("/health", response_model=HealthResponse, summary="API health check")
def health_check() -> HealthResponse:
    """Liveness probe of the application.

    By design this endpoint does NOT check database connectivity so the
    service can report liveness even when PostgreSQL is not running
    (the prototype does not require the database yet).
    """
    return HealthResponse(
        status="ok",
        environment=settings.app_env,
        version=settings.app_version,
        timestamp=datetime.now(UTC),
        simulation_only=True,
    )