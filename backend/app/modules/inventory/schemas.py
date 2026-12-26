"""Inventory module schemas (initial API contracts)."""

from datetime import date

from pydantic import BaseModel, Field


class MedicineBase(BaseModel):
    """Shared attributes of a medicine reference."""

    code: str = Field(min_length=3, max_length=20, examples=["MED-001"])
    name: str = Field(min_length=3, max_length=120)
    category: str = Field(max_length=60)
    presentation: str = Field(max_length=120)
    unit: str = Field(max_length=30, examples=["caja", "frasco", "bolsa"])
    min_stock: int = Field(ge=0, description="Minimum stock level threshold")
    unit_weight_kg: float = Field(gt=0, description="Weight per unit in kg")
    expiry_date: date
    supplier: str = Field(max_length=120)
    storage: str = Field(default="ambient", pattern="^(ambient|cold)$")


class MedicineCreate(MedicineBase):
    """Payload to register a new medicine."""

    stock: int = Field(ge=0)


class MedicineRead(MedicineCreate):
    """Medicine representation returned by the API."""

    id: int

    model_config = {"from_attributes": True}