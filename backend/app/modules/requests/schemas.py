"""Requests module schemas (initial API contracts for Phase 4)."""

from datetime import datetime

from pydantic import BaseModel, Field


class RequestItemCreate(BaseModel):
    """Item of a supply request."""

    medicine_id: int
    quantity: int = Field(gt=0)


class SupplyRequestCreate(BaseModel):
    """Payload to register a supply request."""

    created_by: int
    priority: str = Field(pattern="^(low|medium|high|urgent)$")
    items: list[RequestItemCreate] = Field(min_length=1)
    notes: str | None = None


class RequestItemRead(BaseModel):
    """Item representation of a supply request."""

    medicine_id: int
    medicine_code: str
    medicine_name: str
    quantity: int
    unit_weight_kg: float

    model_config = {"from_attributes": True}


class SupplyRequestRead(BaseModel):
    """Supply request representation returned by the API."""

    id: int
    code: str
    created_at: datetime
    created_by: str
    priority: str
    status: str
    items: list[RequestItemRead]

    model_config = {"from_attributes": True}