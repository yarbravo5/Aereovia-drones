"""Requests module schemas (Phase 4 API contracts).

The requester of a supply request is the authenticated caller (JWT),
never part of the payload; transitions carry their own notes and the
target status is validated against the domain state machine
(app/domain/rules/request_flow.py).
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

RequestPriority = Literal["low", "medium", "high", "urgent"]
RequestStatus = Literal[
    "pendiente",
    "aprobada",
    "en_planificacion",
    "en_transporte",
    "recibida",
    "cancelada",
]


class RequestItemCreate(BaseModel):
    """Item of a supply request: catalog medicine and positive quantity."""

    medicine_id: int
    quantity: int = Field(gt=0, le=100_000)


class SupplyRequestCreate(BaseModel):
    """Payload to register a supply request (status starts at pendiente)."""

    destination_id: int
    priority: RequestPriority
    items: list[RequestItemCreate] = Field(min_length=1, max_length=50)
    notes: str | None = Field(default=None, max_length=2000)


class TransitionCreate(BaseModel):
    """Payload to move a request to its next status.

    `to_status` is schema-validated against the known statuses; whether
    the move is allowed from the current status is decided by the
    domain state machine (409 otherwise).
    """

    to_status: RequestStatus
    notes: str | None = Field(default=None, max_length=255)


class RequestItemRead(BaseModel):
    """Item projection with the medicine catalog context."""

    medicine_id: int
    medicine_code: str
    medicine_name: str
    quantity: int
    unit_weight_kg: float


class RequestStatusHistoryRead(BaseModel):
    """Audited status change: who moved the request and when.

    from_status is null only for the creation event.
    """

    id: int
    from_status: str | None
    to_status: str
    user_id: int
    user_email: str
    notes: str | None
    created_at: datetime


class SupplyRequestRead(BaseModel):
    """Supply request representation returned by the API."""

    id: int
    code: str
    created_at: datetime
    updated_at: datetime
    requester_id: int
    requester_email: str
    destination_id: int
    destination_name: str
    priority: str
    status: str
    notes: str | None
    items: list[RequestItemRead]