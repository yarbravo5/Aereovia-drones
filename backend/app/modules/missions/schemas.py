"""Missions module schemas (initial API contracts for Phase 6/7)."""

from datetime import datetime

from pydantic import BaseModel, Field


class MissionCreate(BaseModel):
    """Payload to plan a mission."""

    request_id: int
    aircraft_id: int
    route_id: int
    payload_kg: float = Field(gt=0)


class MissionRead(BaseModel):
    """Mission representation returned by the API."""

    id: int
    code: str
    request_id: int
    aircraft_id: int
    route_id: int
    route_label: str
    created_at: datetime
    status: str
    distance_km: float
    duration_min: int
    payload_kg: float

    model_config = {"from_attributes": True}