"""Cross-cutting API schemas shared by all modules."""

from datetime import datetime

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Liveness response of the application."""

    status: str
    environment: str
    version: str
    timestamp: datetime
    simulation_only: bool


class MessageResponse(BaseModel):
    """Simple message envelope."""

    message: str