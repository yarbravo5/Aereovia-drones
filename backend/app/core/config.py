"""Centralized application settings (environment driven).

All sensitive values must be provided through environment variables and are
never committed to the repository. Defaults below are placeholders for
local development only.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables / .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Application metadata
    app_name: str = "Aereovia API"
    app_description: str = (
        "REST API of the platform for management, planning and monitoring of "
        "SIMULATED medicine supply scenarios using unmanned aircraft towards "
        "Hospital de Nazareth (Sumapaz, Bogota D.C.). Simulation only: this "
        "API never connects to physical drones or real navigation systems."
    )
    app_version: str = "0.1.0"
    app_env: str = "development"

    # API configuration
    api_v1_prefix: str = "/api/v1"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Database (PostgreSQL) - placeholder credentials for local development
    database_url: str = "postgresql+psycopg://aereovia:aereovia@localhost:5432/aereovia"

    # Authentication (JWT): set a strong random secret (>= 32 bytes) via the environment
    jwt_secret_key: str = "change-me-in-env-need-32-bytes-or-more!"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    # Seed bootstrap (database/seeds/seed.py) - local development only.
    # The admin password must live in backend/.env (or the team vault),
    # never committed to the repository.
    seed_admin_email: str = "admin@aereovia.local"
    seed_admin_password: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        """CORS origins parsed from the comma-separated configuration."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Cached settings accessor (single instance per process)."""
    return Settings()