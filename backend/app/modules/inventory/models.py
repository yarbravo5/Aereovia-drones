"""Inventory ORM models (initial version).

These models are PREPARED but not yet wired to migrations or endpoints.
Alembic migrations will be generated in Phase 2/3 of the roadmap.
"""

from datetime import date

from sqlalchemy import Date, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class Medicine(Base):
    """Medicine reference registered in the platform catalog."""

    __tablename__ = "medicines"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    presentation: Mapped[str] = mapped_column(String(120), nullable=False)
    unit: Mapped[str] = mapped_column(String(30), nullable=False)
    stock: Mapped[int] = mapped_column(default=0, nullable=False)
    min_stock: Mapped[int] = mapped_column(default=0, nullable=False)
    unit_weight_kg: Mapped[float] = mapped_column(Numeric(8, 3), nullable=False)
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False)
    supplier: Mapped[str] = mapped_column(String(120), nullable=False)
    storage: Mapped[str] = mapped_column(String(20), default="ambient")