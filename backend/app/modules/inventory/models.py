"""Inventory ORM models (Phase 3).

Medicine catalog, stock levels per storage Location (warehouse) and the
movement ledger that audits every stock change. Table names follow the
physical convention of the ER model (plural, English); the ER
attributes keep their Phase 1 English column names.

The stored movement quantity is the SIGNED delta applied to the
inventory (entrada positive, salida negative, ajuste +/-), so the
current stock is always reconstructible from the ledger.
"""

from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Numeric, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.modules.users.models import User


class Medicine(Base):
    """Medicine reference registered in the platform catalog."""

    __tablename__ = "medicines"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    presentation: Mapped[str] = mapped_column(String(120), nullable=False)
    unit: Mapped[str] = mapped_column(String(30), nullable=False)
    unit_weight_kg: Mapped[float] = mapped_column(Numeric(8, 3), nullable=False)
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False)
    supplier: Mapped[str] = mapped_column(String(120), nullable=False)
    storage: Mapped[str] = mapped_column(String(20), default="ambient", nullable=False)

    stock_records: Mapped[list["Inventory"]] = relationship(back_populates="medicine")


class Location(Base):
    """Storage location: warehouse or delivery point (ER: Ubicacion).

    Minimal Phase 3 version: geographic fields (latitude, longitude,
    geom) arrive with Phase 6 (routes). `type` keeps the ER values:
    origen / destino / intermedio.
    """

    __tablename__ = "locations"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)

    stock_records: Mapped[list["Inventory"]] = relationship(back_populates="location")


class Inventory(Base):
    """Stock level of one medicine at one location (stock por bodega)."""

    __tablename__ = "inventories"
    __table_args__ = (
        UniqueConstraint("medicine_id", "location_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    medicine_id: Mapped[int] = mapped_column(
        ForeignKey("medicines.id"), nullable=False, index=True
    )
    location_id: Mapped[int] = mapped_column(
        ForeignKey("locations.id"), nullable=False, index=True
    )
    quantity: Mapped[int] = mapped_column(default=0, nullable=False)
    min_stock: Mapped[int] = mapped_column(default=0, nullable=False)

    medicine: Mapped["Medicine"] = relationship(back_populates="stock_records")
    location: Mapped["Location"] = relationship(back_populates="stock_records")
    movements: Mapped[list["InventoryMovement"]] = relationship(back_populates="inventory")


class InventoryMovement(Base):
    """Auditable ledger entry: who changed which stock, by how much, when.

    ER: MovimientoInventario. `type` keeps the ER values
    (entrada / salida / ajuste); `quantity` stores the signed delta.
    """

    __tablename__ = "inventory_movements"

    id: Mapped[int] = mapped_column(primary_key=True)
    inventory_id: Mapped[int] = mapped_column(
        ForeignKey("inventories.id"), nullable=False, index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    quantity: Mapped[int] = mapped_column(nullable=False)
    reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    inventory: Mapped["Inventory"] = relationship(back_populates="movements")
    user: Mapped["User"] = relationship()