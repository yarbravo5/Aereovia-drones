"""Aircraft module schemas (initial API contracts)."""

from pydantic import BaseModel, Field


class AircraftBase(BaseModel):
    """Shared attributes of an unmanned aircraft registration."""

    code: str = Field(min_length=2, max_length=20, examples=["AE-01"])
    model: str = Field(min_length=2, max_length=120)
    type: str = Field(pattern="^(multirotor|fixed_wing|vtol_hybrid)$")
    cruise_speed_kmh: float = Field(gt=0)
    autonomy_min: int = Field(gt=0)
    payload_kg: float = Field(gt=0)
    battery_wh: int = Field(gt=0)
    notes: str | None = None


class AircraftCreate(AircraftBase):
    """Payload to register a new aircraft."""

    status: str = Field(default="available", pattern="^(available|on_mission|maintenance|retired)$")


class AircraftRead(AircraftCreate):
    """Aircraft representation returned by the API."""

    id: int

    model_config = {"from_attributes": True}