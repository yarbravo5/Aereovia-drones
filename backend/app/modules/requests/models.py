"""Requests ORM models (Phase 4).

Supply requests (ER: Solicitud), their items (ER: DetalleSolicitud) and
the status history that audits every state change. Table names follow
the physical convention of the ER model (plural, English); the ER
attributes keep their English column names like the Phase 3 models.

The `status` column keeps the ER values (pendiente / aprobada /
en_planificacion / en_transporte / recibida / cancelada). Valid moves
are enforced by the domain state machine
(app/domain/rules/request_flow.py), never by the database alone.
"""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.modules.inventory.models import Location, Medicine
from app.modules.users.models import User


class SupplyRequest(Base):
    """Supply request registered by a user (ER: Solicitud)."""

    __tablename__ = "requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    requester_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, index=True
    )
    destination_id: Mapped[int] = mapped_column(
        ForeignKey("locations.id"), nullable=False, index=True
    )
    priority: Mapped[str] = mapped_column(String(10), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    requester: Mapped["User"] = relationship()
    destination: Mapped["Location"] = relationship()
    items: Mapped[list["RequestItem"]] = relationship(
        back_populates="request", cascade="all, delete-orphan"
    )
    status_history: Mapped[list["RequestStatusHistory"]] = relationship(
        back_populates="request", cascade="all, delete-orphan"
    )


class RequestItem(Base):
    """Item of a supply request: medicine and quantity (ER: DetalleSolicitud)."""

    __tablename__ = "request_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(
        ForeignKey("requests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    medicine_id: Mapped[int] = mapped_column(
        ForeignKey("medicines.id"), nullable=False, index=True
    )
    quantity: Mapped[int] = mapped_column(nullable=False)

    request: Mapped["SupplyRequest"] = relationship(back_populates="items")
    medicine: Mapped["Medicine"] = relationship()


class RequestStatusHistory(Base):
    """Auditable status change: who moved the request, from where to where, when.

    The creation event is stored with from_status = NULL, so the full
    chain of a request is reconstructible from this table alone.
    """

    __tablename__ = "request_status_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(
        ForeignKey("requests.id", ondelete="CASCADE"), nullable=False, index=True
    )
    from_status: Mapped[str | None] = mapped_column(String(20), nullable=True)
    to_status: Mapped[str] = mapped_column(String(20), nullable=False)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, index=True
    )
    notes: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    request: Mapped["SupplyRequest"] = relationship(back_populates="status_history")
    user: Mapped["User"] = relationship()