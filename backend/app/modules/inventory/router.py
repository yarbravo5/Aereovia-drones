"""inventory module: medicines, stock, movements and alerts (Phase 3).

Endpoints (all require authentication; permissions refine access):

- GET    /inventory/medicines          list + search/filters
- POST   /inventory/medicines          create (inventory:write)
- GET    /inventory/medicines/{id}     detail
- PATCH  /inventory/medicines/{id}     update
- DELETE /inventory/medicines/{id}     remove (409 if it has stock records)
- GET    /inventory/locations          read-only list (seed-managed)
- GET    /inventory/stock              stock levels (+ filters, low flag)
- POST   /inventory/stock              initial stock (audited entrada)
- PATCH  /inventory/stock/{id}         min_stock threshold update
- POST   /inventory/movements          THE auditable stock change
- GET    /inventory/movements          audit ledger (+ filters)
- GET    /inventory/alerts             low / out-of-stock alerts

Design rule: stock quantities change exclusively through movements, so
every change leaves a ledger entry (who, what, how much, when) and the
current stock can be reconstructed from the ledger.
"""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.database.session import get_db
from app.modules.auth.dependencies import get_current_user, require_permission
from app.modules.auth.permissions import INVENTORY_READ, INVENTORY_WRITE
from app.modules.inventory.models import (
    Inventory,
    InventoryMovement,
    Location,
    Medicine,
)
from app.modules.inventory.schemas import (
    LocationRead,
    MedicineCreate,
    MedicineRead,
    MedicineUpdate,
    MovementCreate,
    MovementRead,
    StockAlertRead,
    StockCreate,
    StockMinStockUpdate,
    StockRead,
)
from app.modules.users.models import User

router = APIRouter(
    prefix="/inventory",
    tags=["inventory"],
    # Phase 2: every endpoint requires a valid JWT (401 without one).
    dependencies=[Depends(get_current_user)],
)

_STOCK_OPTIONS = (
    selectinload(Inventory.medicine),
    selectinload(Inventory.location),
)
_MOVEMENT_OPTIONS = (
    selectinload(InventoryMovement.inventory).selectinload(Inventory.medicine),
    selectinload(InventoryMovement.inventory).selectinload(Inventory.location),
    selectinload(InventoryMovement.user),
)


def _not_found(entity: str, key) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND, detail=f"{entity} not found: {key}"
    )


def _stock_read(record: Inventory) -> StockRead:
    """Project a stock record with medicine/location context."""
    return StockRead(
        id=record.id,
        medicine_id=record.medicine_id,
        medicine_code=record.medicine.code,
        medicine_name=record.medicine.name,
        location_id=record.location_id,
        location_name=record.location.name,
        quantity=record.quantity,
        min_stock=record.min_stock,
        is_low=record.quantity <= record.min_stock,
    )


def _movement_read(entry: InventoryMovement) -> MovementRead:
    """Project a ledger entry with inventory/user context."""
    return MovementRead(
        id=entry.id,
        inventory_id=entry.inventory_id,
        medicine_id=entry.inventory.medicine_id,
        medicine_code=entry.inventory.medicine.code,
        location_name=entry.inventory.location.name,
        user_id=entry.user_id,
        user_email=entry.user.email,
        type=entry.type,
        quantity=entry.quantity,
        reason=entry.reason,
        created_at=entry.created_at,
    )


def _apply_movement(
    db: Session,
    record: Inventory,
    user: User,
    movement_type: str,
    delta: int,
    reason: str | None,
) -> InventoryMovement:
    """Update the stock and append the signed ledger entry (one commit)."""
    record.quantity += delta
    entry = InventoryMovement(
        inventory_id=record.id,
        user_id=user.id,
        type=movement_type,
        quantity=delta,
        reason=reason,
    )
    db.add(entry)
    return entry


# ---------------------------------------------------------------- medicines


@router.get("/medicines", response_model=list[MedicineRead])
def list_medicines(
    q: str | None = Query(default=None, max_length=120),
    category: str | None = Query(default=None, max_length=60),
    storage: str | None = Query(default=None, max_length=20),
    expiry_before: date | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_READ)),
) -> list[MedicineRead]:
    """Search medicines by free text (code/name/category) and filters."""
    stmt = select(Medicine)
    if q:
        pattern = f"%{q}%"
        stmt = stmt.where(
            or_(
                Medicine.code.ilike(pattern),
                Medicine.name.ilike(pattern),
                Medicine.category.ilike(pattern),
            )
        )
    if category:
        stmt = stmt.where(Medicine.category == category)
    if storage:
        stmt = stmt.where(Medicine.storage == storage)
    if expiry_before:
        stmt = stmt.where(Medicine.expiry_date <= expiry_before)
    stmt = stmt.order_by(Medicine.id).limit(limit).offset(offset)
    return list(db.scalars(stmt))


@router.post(
    "/medicines",
    response_model=MedicineRead,
    status_code=status.HTTP_201_CREATED,
)
def create_medicine(
    payload: MedicineCreate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_WRITE)),
) -> MedicineRead:
    """Register a new medicine in the catalog (stock is set separately)."""
    if db.scalar(select(Medicine).where(Medicine.code == payload.code)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Code already registered: {payload.code}",
        )
    medicine = Medicine(**payload.model_dump())
    db.add(medicine)
    db.commit()
    db.refresh(medicine)
    return medicine


@router.get("/medicines/{medicine_id}", response_model=MedicineRead)
def read_medicine(
    medicine_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_READ)),
) -> MedicineRead:
    """Detail of one medicine from the catalog."""
    medicine = db.get(Medicine, medicine_id)
    if medicine is None:
        raise _not_found("Medicine", medicine_id)
    return medicine


@router.patch("/medicines/{medicine_id}", response_model=MedicineRead)
def update_medicine(
    medicine_id: int,
    payload: MedicineUpdate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_WRITE)),
) -> MedicineRead:
    """Partially update a medicine (`code` is immutable)."""
    medicine = db.get(Medicine, medicine_id)
    if medicine is None:
        raise _not_found("Medicine", medicine_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(medicine, field, value)
    db.commit()
    db.refresh(medicine)
    return medicine


@router.delete("/medicines/{medicine_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_medicine(
    medicine_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_WRITE)),
) -> None:
    """Remove a medicine; refused (409) while it has stock records."""
    medicine = db.get(Medicine, medicine_id)
    if medicine is None:
        raise _not_found("Medicine", medicine_id)
    has_stock = db.scalar(
        select(Inventory.id).where(Inventory.medicine_id == medicine_id).limit(1)
    )
    if has_stock is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Medicine has inventory records and cannot be deleted; "
                "the audit history must be preserved."
            ),
        )
    db.delete(medicine)
    db.commit()


# --------------------------------------------------------------- locations


@router.get("/locations", response_model=list[LocationRead])
def list_locations(
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_READ)),
) -> list[LocationRead]:
    """Storage locations available for stock (read-only, seed-managed)."""
    return list(db.scalars(select(Location).order_by(Location.id)))


# ------------------------------------------------------------------- stock


@router.get("/stock", response_model=list[StockRead])
def list_stock(
    medicine_id: int | None = None,
    location_id: int | None = None,
    low: bool | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_READ)),
) -> list[StockRead]:
    """Stock levels per location with optional filters (low = alerts)."""
    stmt = select(Inventory).options(*_STOCK_OPTIONS)
    if medicine_id is not None:
        stmt = stmt.where(Inventory.medicine_id == medicine_id)
    if location_id is not None:
        stmt = stmt.where(Inventory.location_id == location_id)
    if low:
        stmt = stmt.where(Inventory.quantity <= Inventory.min_stock)
    stmt = stmt.order_by(Inventory.id).limit(limit).offset(offset)
    return [_stock_read(record) for record in db.scalars(stmt)]


@router.post("/stock", response_model=StockRead, status_code=status.HTTP_201_CREATED)
def create_stock(
    payload: StockCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(INVENTORY_WRITE)),
) -> StockRead:
    """Create the initial stock of a medicine at a location (audited)."""
    medicine = db.get(Medicine, payload.medicine_id)
    if medicine is None:
        raise _not_found("Medicine", payload.medicine_id)
    location = db.get(Location, payload.location_id)
    if location is None:
        raise _not_found("Location", payload.location_id)
    existing = db.scalar(
        select(Inventory).where(
            Inventory.medicine_id == payload.medicine_id,
            Inventory.location_id == payload.location_id,
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Stock already exists for medicine {payload.medicine_id} "
                f"at location {payload.location_id}"
            ),
        )
    record = Inventory(
        medicine_id=payload.medicine_id,
        location_id=payload.location_id,
        quantity=0,
        min_stock=payload.min_stock,
    )
    db.add(record)
    db.flush()
    _apply_movement(
        db,
        record,
        user,
        "entrada",
        payload.quantity,
        payload.reason or "initial stock",
    )
    db.commit()
    db.refresh(record)
    return _stock_read(record)


@router.patch("/stock/{inventory_id}", response_model=StockRead)
def update_stock_threshold(
    inventory_id: int,
    payload: StockMinStockUpdate,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_WRITE)),
) -> StockRead:
    """Update the minimum-stock threshold (quantities move via /movements)."""
    record = db.get(Inventory, inventory_id)
    if record is None:
        raise _not_found("Inventory", inventory_id)
    record.min_stock = payload.min_stock
    db.commit()
    db.refresh(record)
    return _stock_read(record)


# -------------------------------------------------------------- movements


@router.post(
    "/movements", response_model=MovementRead, status_code=status.HTTP_201_CREATED
)
def create_movement(
    payload: MovementCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(INVENTORY_WRITE)),
) -> MovementRead:
    """Register an auditable stock movement (who, what, how much, when).

    entrada/salida: `quantity` is the amount (> 0) to add/remove.
    ajuste: `quantity` is the NEW absolute total of the stock record.
    """
    record = db.get(Inventory, payload.inventory_id)
    if record is None:
        raise _not_found("Inventory", payload.inventory_id)

    if payload.type in ("entrada", "salida"):
        if payload.quantity == 0:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="entrada/salida movements require a quantity greater than zero",
            )
        delta = payload.quantity if payload.type == "entrada" else -payload.quantity
        if record.quantity + delta < 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Insufficient stock: available "
                    f"{record.quantity}, requested {payload.quantity}"
                ),
            )
    else:  # ajuste: absolute target
        delta = payload.quantity - record.quantity

    entry = _apply_movement(db, record, user, payload.type, delta, payload.reason)
    db.commit()
    db.refresh(record)
    db.refresh(entry)
    return _movement_read(entry)


@router.get("/movements", response_model=list[MovementRead])
def list_movements(
    inventory_id: int | None = None,
    medicine_id: int | None = None,
    movement_type: str | None = Query(default=None, max_length=20),
    user_id: int | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_READ)),
) -> list[MovementRead]:
    """Audit ledger: every stock change with its actor and timestamp."""
    stmt = select(InventoryMovement).options(*_MOVEMENT_OPTIONS)
    if medicine_id is not None:
        stmt = stmt.join(InventoryMovement.inventory).where(
            Inventory.medicine_id == medicine_id
        )
    if inventory_id is not None:
        stmt = stmt.where(InventoryMovement.inventory_id == inventory_id)
    if movement_type is not None:
        stmt = stmt.where(InventoryMovement.type == movement_type)
    if user_id is not None:
        stmt = stmt.where(InventoryMovement.user_id == user_id)
    stmt = stmt.order_by(
        InventoryMovement.created_at.desc(), InventoryMovement.id.desc()
    ).limit(limit).offset(offset)
    return [_movement_read(entry) for entry in db.scalars(stmt)]


# ----------------------------------------------------------------- alerts


@router.get("/alerts", response_model=list[StockAlertRead])
def list_stock_alerts(
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(INVENTORY_READ)),
) -> list[StockAlertRead]:
    """Stock levels at or below their minimum threshold (backend-computed)."""
    stmt = (
        select(Inventory)
        .options(*_STOCK_OPTIONS)
        .where(Inventory.quantity <= Inventory.min_stock)
        .order_by(Inventory.quantity)
    )
    alerts: list[StockAlertRead] = []
    for record in db.scalars(stmt):
        alerts.append(
            StockAlertRead(
                inventory_id=record.id,
                medicine_id=record.medicine_id,
                medicine_code=record.medicine.code,
                medicine_name=record.medicine.name,
                location_id=record.location_id,
                location_name=record.location.name,
                quantity=record.quantity,
                min_stock=record.min_stock,
                status="out_of_stock" if record.quantity == 0 else "low",
            )
        )
    return alerts