"""Aereovia FastAPI application entry point."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.api import api_router
from app.api.v1.health import health_check
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description=settings.app_description,
    version=settings.app_version,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Versioned API (functional modules + health under the v1 prefix)
app.include_router(api_router, prefix=settings.api_v1_prefix)


@app.get("/", tags=["root"], summary="Service information")
def root_info() -> dict[str, str]:
    """Basic service metadata for quick browser verification."""
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
        "docs": "/docs",
        "api_prefix": settings.api_v1_prefix,
        "simulation_only": "true",
    }


@app.get("/health", tags=["health"], summary="Root health check (infrastructure)")
def root_health():
    """Liveness probe for infrastructure (docker healthchecks, proxies).

    Delegates to the /api/v1/health implementation so both probes always
    report the same information.
    """
    return health_check()