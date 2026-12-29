"""Inventory module schemas (Phase 3 API contracts).

Quantities change exclusively through movements: MedicineCreate has no
stock field and stock updates go through POST /inventory/movements so
every change leaves an auditable ledger entry.
"""

from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

MOVEMENT_TYPES = ("entrada", "salida", "ajuste")


# ---------------------------------------------------------------- medicines


class MedicineBase(BaseModel):
    """Shared attributes of a medicine reference (catalog)."""

    code: str = Field(min_length=3, max_length=20, examples=["MED-001"])
    name: str = Field(min_length=3, max_length=120)
    category: str = Field(min_length=1, max_length=60)
    presentation: str = Field(min_length=1, max_length=120)
    unit: str = Field(min_length=1, max_length=30, examples=["caja", "frasco", "bolsa"])
    unit_weight_kg: Decimal = Field(gt=0, max_digits=8, decimal_places=3)
    expiry_date: date
    supplier: str = Field(min_length=1, max_length=120)
    storage: Literal["ambient", "cold"] = "ambient"


class MedicineCreate(MedicineBase):
    """Payload to register a new medicine (stock is set separately)."""


class MedicineUpdate(BaseModel):
    """Partial medicine update; `code` is immutable (natural key)."""

    name: str | None = Field(default=None, min_length=3, max_length=120)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    presentation: str | None = Field(default=None, min_length=1, max_length=120)
    unit: str | None = Field(default=None, min_length=1, max_length=30)
    unit_weight_kg: Decimal | None = Field(
        default=None, gt=0, max_digits=8, decimal_places=3
    )
    expiry_date: date | None = None
    supplier: str | None = Field(default=None, min_length=1, max_length=120)
    storage: Literal["ambient", "cold"] | None = None


class MedicineRead(MedicineBase):
    """Medicine representation returned by the API."""

    id: int

    model_config = {"from_attributes": True}


# --------------------------------------------------------------- locations


class LocationRead(BaseModel):
    """Storage location representation (read-only in Phase 3)."""

    id: int
    name: str
    type: str
    description: str | None

    model_config = {"from_attributes": True}


# ------------------------------------------------------------------- stock


class StockCreate(BaseModel):
    """Initial stock level of a medicine at a location.

    Registers an `entrada` movement for the initial quantity, so the
    ledger starts in sync with the stock.
    """

    medicine_id: int
    location_id: int
    quantity: int = Field(ge=0)
    min_stock: int = Field(default=0, ge=0)
    reason: str | None = Field(default=None, max_length=255)


class StockRead(BaseModel):
    """Stock level projection with medicine/location context."""

    id: int
    medicine_id: int
    medicine_code: str
    medicine_name: str
    location_id: int
    location_name: str
    quantity: int
    min_stock: int
    is_low: bool


class StockMinStockUpdate(BaseModel):
    """Threshold update (configuration; does not change quantity)."""

    min_stock: int = Field(ge=0)


# -------------------------------------------------------------- movements


class MovementCreate(BaseModel):
    """Payload for an auditable stock movement.

    entrada/salida: `quantity` is the amount to add/remove (> 0).
    ajuste: `quantity` is the NEW absolute total of the stock record.
    """

    inventory_id: int
    type: Literal["entrada", "salida", "ajuste"]
    quantity: int = Field(ge=0)
    reason: str | None = Field(default=None, max_length=255)


class MovementRead(BaseModel):
    """Ledger entry with inventory/user context (audit view)."""

    id: int
    inventory_id: int
    medicine_id: int
    medicine_code: str
    location_name: str
    user_id: int
    user_email: str
    type: str
    quantity: int
    reason: str | None
    created_at: datetime


# ----------------------------------------------------------------- alerts


class StockAlertRead(BaseModel):
    """Low/out-of-stock alert computed by the backend."""

    inventory_id: int
    medicine_id: int
    medicine_code: str
    medicine_name: str
    location_id: int
    location_name: str
    quantity: int
    min_stock: int
    status: Literal["low", "out_of_stock"]