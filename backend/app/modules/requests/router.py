"""requests module: supply request lifecycle (Phase 4).

Endpoints (all require authentication; permissions refine access):

- POST /requests                   create with items (requests:create)
- GET  /requests                   list + filters (requests:read)
- GET  /requests/{id}              detail
- GET  /requests/{id}/history      audited status changes (requests:read)
- POST /requests/{id}/transitions  state machine + role permissions

Design rules:

- transitions are validated in the BACKEND against the domain state
  machine (app/domain/rules/request_flow.py): an invalid move answers
  409 no matter what the UI allowed, so the flow can never be
  corrupted from the client;
- every state change appends a RequestStatusHistory row (who, from,
  to, when, why): the audit trail is always reconstructible and the
  history endpoint makes it consultable;
- cancelling requires ownership unless the role holds the wildcard:
  requesters can only cancel their own requests.
"""

from datetime import datetime, timezone
from typing import get_args
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database.session import get_db
from app.domain.rules.request_flow import (
    REQUEST_STATUS_FLOW,
    REQUEST_STATUSES,
    INITIAL_STATUS,
    can_transition,
)
from app.modules.auth.dependencies import get_current_user, require_permission
from app.modules.auth.permissions import (
    ALL_PERMISSIONS,
    REQUESTS_APPROVE,
    REQUESTS_CANCEL,
    REQUESTS_CREATE,
    REQUESTS_DISPATCH,
    REQUESTS_PLAN,
    REQUESTS_READ,
    REQUESTS_RECEIVE,
    role_has_permission,
)
from app.modules.inventory.models import Location, Medicine
from app.modules.requests.models import (
    RequestItem,
    RequestStatusHistory,
    SupplyRequest,
)
from app.modules.requests.schemas import (
    RequestItemRead,
    RequestPriority,
    RequestStatusHistoryRead,
    SupplyRequestCreate,
    SupplyRequestRead,
    TransitionCreate,
)
from app.modules.users.models import User

router = APIRouter(
    prefix="/requests",
    tags=["requests"],
    # Phase 2: every endpoint requires a valid JWT (401 without one).
    dependencies=[Depends(get_current_user)],
)

# One matrix action per target status; pendiente is only reachable as
# the initial status at creation, so it has no transition action.
TRANSITION_PERMISSIONS: dict[str, str] = {
    "aprobada": REQUESTS_APPROVE,
    "en_planificacion": REQUESTS_PLAN,
    "en_transporte": REQUESTS_DISPATCH,
    "recibida": REQUESTS_RECEIVE,
    "cancelada": REQUESTS_CANCEL,
}

# The map must cover exactly the statuses the state machine can move TO
# (import-time guard: pendiente is only reachable as the initial status
# at creation, so it must NOT appear here or in the flow targets).
_expected_targets = {
    target for targets in REQUEST_STATUS_FLOW.values() for target in targets
}
# Explicit raise instead of assert: assert statements are stripped under
# `python -O`, and this guard must survive optimized deployments.
if set(TRANSITION_PERMISSIONS) != _expected_targets:
    raise RuntimeError(
        "TRANSITION_PERMISSIONS drifted from REQUEST_STATUS_FLOW: "
        f"{sorted(TRANSITION_PERMISSIONS)} vs {sorted(_expected_targets)}"
    )

_REQUEST_OPTIONS = (
    selectinload(SupplyRequest.items).selectinload(RequestItem.medicine),
    selectinload(SupplyRequest.requester),
    selectinload(SupplyRequest.destination),
)


def _not_found(entity: str, key) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND, detail=f"{entity} not found: {key}"
    )


def _request_read(request: SupplyRequest) -> SupplyRequestRead:
    """Project a request with its items and requester/destination context."""
    return SupplyRequestRead(
        id=request.id,
        code=request.code,
        created_at=request.created_at,
        updated_at=request.updated_at,
        requester_id=request.requester_id,
        requester_email=request.requester.email,
        destination_id=request.destination_id,
        destination_name=request.destination.name,
        priority=request.priority,
        status=request.status,
        notes=request.notes,
        items=[
            RequestItemRead(
                medicine_id=item.medicine_id,
                medicine_code=item.medicine.code,
                medicine_name=item.medicine.name,
                quantity=item.quantity,
                unit_weight_kg=float(item.medicine.unit_weight_kg),
            )
            for item in request.items
        ],
    )


def _transition_forbidden(user: User, request: SupplyRequest) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=(
            f"User '{user.email}' can only cancel its own requests "
            f"(request {request.code} belongs to '{request.requester.email}')."
        ),
    )


# ---------------------------------------------------------------- requests


@router.get("", response_model=list[SupplyRequestRead])
def list_requests(
    status_filter: str | None = Query(default=None, alias="status", max_length=20),
    priority: str | None = Query(default=None, max_length=10),
    requester_id: int | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(REQUESTS_READ)),
) -> list[SupplyRequestRead]:
    """List supply requests with optional status/priority/requester filters."""
    if status_filter is not None and status_filter not in REQUEST_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Unknown status: {status_filter}",
        )
    stmt = select(SupplyRequest).options(*_REQUEST_OPTIONS)
    if status_filter is not None:
        stmt = stmt.where(SupplyRequest.status == status_filter)
    if priority is not None and priority not in get_args(RequestPriority):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Unknown priority: {priority}",
        )
    if priority is not None:
        stmt = stmt.where(SupplyRequest.priority == priority)
    if requester_id is not None:
        stmt = stmt.where(SupplyRequest.requester_id == requester_id)
    stmt = stmt.order_by(SupplyRequest.id.desc()).limit(limit).offset(offset)
    return [_request_read(request) for request in db.scalars(stmt)]


@router.post("", response_model=SupplyRequestRead, status_code=status.HTTP_201_CREATED)
def create_request(
    payload: SupplyRequestCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(REQUESTS_CREATE)),
) -> SupplyRequestRead:
    """Register a supply request with its items (status: pendiente).

    The requester is the authenticated caller; every item medicine must
    exist in the catalog and the destination must be a 'destino'
    location.
    """
    destination = db.get(Location, payload.destination_id)
    if destination is None:
        raise _not_found("Location", payload.destination_id)
    if destination.type != "destino":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"Destination must be a 'destino' location; "
                f"'{destination.name}' is of type '{destination.type}'."
            ),
        )

    medicine_ids = [item.medicine_id for item in payload.items]
    duplicates = sorted(
        {mid for mid in medicine_ids if medicine_ids.count(mid) > 1}
    )
    if duplicates:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Duplicate medicines in items: {duplicates}",
        )
    medicines = {
        medicine.id: medicine
        for medicine in db.scalars(
            select(Medicine).where(Medicine.id.in_(medicine_ids))
        )
    }
    missing = sorted(set(medicine_ids) - medicines.keys())
    if missing:
        raise _not_found("Medicine(s)", missing)

    # Unique placeholder within the String(20) column: the INSERT cannot
    # leave `code` NULL, but the final SOL- code derives from the assigned
    # id. Both happen inside the same transaction, so the placeholder
    # (18 chars; PostgreSQL enforces the VARCHAR length) never becomes
    # visible.
    request = SupplyRequest(
        code=f"P-{uuid4().hex[:16]}",
        requester_id=user.id,
        destination_id=destination.id,
        priority=payload.priority,
        status=INITIAL_STATUS,
        notes=payload.notes,
    )
    request.items = [
        RequestItem(medicine_id=item.medicine_id, quantity=item.quantity)
        for item in payload.items
    ]
    db.add(request)
    db.flush()  # assigns the id used by the human-readable code
    request.code = f"SOL-{datetime.now(timezone.utc).year}-{request.id:03d}"
    db.add(
        RequestStatusHistory(
            request_id=request.id,
            from_status=None,
            to_status=INITIAL_STATUS,
            user_id=user.id,
        )
    )
    db.commit()
    db.refresh(request)
    return _request_read(request)


@router.get("/{request_id}", response_model=SupplyRequestRead)
def read_request(
    request_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(REQUESTS_READ)),
) -> SupplyRequestRead:
    """Detail of one supply request with its items."""
    request = db.scalar(
        select(SupplyRequest)
        .options(*_REQUEST_OPTIONS)
        .where(SupplyRequest.id == request_id)
    )
    if request is None:
        raise _not_found("Request", request_id)
    return _request_read(request)


@router.get("/{request_id}/history", response_model=list[RequestStatusHistoryRead])
def list_request_history(
    request_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(REQUESTS_READ)),
) -> list[RequestStatusHistoryRead]:
    """Audited status changes of one request (chronological).

    The first entry is the creation event (from_status null).
    """
    request = db.get(SupplyRequest, request_id)
    if request is None:
        raise _not_found("Request", request_id)
    entries = db.scalars(
        select(RequestStatusHistory)
        .options(selectinload(RequestStatusHistory.user))
        .where(RequestStatusHistory.request_id == request_id)
        .order_by(RequestStatusHistory.id)
    )
    return [
        RequestStatusHistoryRead(
            id=entry.id,
            from_status=entry.from_status,
            to_status=entry.to_status,
            user_id=entry.user_id,
            user_email=entry.user.email,
            notes=entry.notes,
            created_at=entry.created_at,
        )
        for entry in entries
    ]


# ------------------------------------------------------------ transitions


@router.post("/{request_id}/transitions", response_model=SupplyRequestRead)
def create_transition(
    request_id: int,
    payload: TransitionCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SupplyRequestRead:
    """Move a request to its next status (validated in the backend).

    Order of guarantees: the request must exist (404), the move must be
    allowed by the state machine (409), the role must hold the
    transition action (403) and cancellation additionally requires
    ownership unless the role holds the wildcard (403).
    """
    # Row-level lock: two concurrent transitions from the same state must
    # not both pass the state machine (the loser re-reads the committed
    # status and gets a controlled 409). SQLite ignores FOR UPDATE; its
    # single-writer lock gives the same guarantee in the tests.
    request = db.get(SupplyRequest, request_id, with_for_update=True)
    if request is None:
        raise _not_found("Request", request_id)

    if not can_transition(request.status, payload.to_status):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Invalid transition: '{request.status}' -> "
                f"'{payload.to_status}'"
            ),
        )

    action = TRANSITION_PERMISSIONS[payload.to_status]
    if not role_has_permission(user.role.name, action):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions for this operation.",
        )
    if (
        action == REQUESTS_CANCEL
        and request.requester_id != user.id
        and not role_has_permission(user.role.name, ALL_PERMISSIONS)
    ):
        raise _transition_forbidden(user, request)

    db.add(
        RequestStatusHistory(
            request_id=request.id,
            from_status=request.status,
            to_status=payload.to_status,
            user_id=user.id,
            notes=payload.notes,
        )
    )
    request.status = payload.to_status
    db.commit()

    refreshed = db.scalar(
        select(SupplyRequest)
        .options(*_REQUEST_OPTIONS)
        .where(SupplyRequest.id == request_id)
    )
    assert refreshed is not None
    return _request_read(refreshed)