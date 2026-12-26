"""Aircraft ORM models (initial version).

Prepared for Phase 5 of the roadmap; not wired to endpoints yet.
"""

from sqlalchemy import Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class Aircraft(Base):
    """Unmanned aircraft registered in the simulated fleet."""

    __tablename__ = "aircraft"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    model: Mapped[str] = mapped_column(String(120), nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    cruise_speed_kmh: Mapped[float] = mapped_column(Numeric(6, 1), nullable=False)
    autonomy_min: Mapped[int] = mapped_column(nullable=False)
    payload_kg: Mapped[float] = mapped_column(Numeric(6, 2), nullable=False)
    battery_wh: Mapped[int] = mapped_column(nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="available")
    notes: Mapped[str | None] = mapped_column(String(255), nullable=True)