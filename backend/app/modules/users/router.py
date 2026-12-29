"""users module: admin-only user management (Phase 2).

GET    /api/v1/users/                      list users
POST   /api/v1/users/                      create a user
PATCH  /api/v1/users/{user_id}/activation  activate / deactivate

Every route requires the admin role: 401 without a valid token and 403
for authenticated non-admin roles. Passwords are hashed with bcrypt.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database.session import get_db
from app.modules.auth.dependencies import require_admin
from app.modules.auth.security import hash_password
from app.modules.users.models import Role, User
from app.modules.users.schemas import UserActivationUpdate, UserCreate, UserPublic

router = APIRouter(prefix="/users", tags=["users"])


def _to_public(user: User) -> UserPublic:
    """Project an ORM user into its public schema."""
    return UserPublic(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        is_active=user.is_active,
        role=user.role.name,
    )


@router.get("", response_model=list[UserPublic], summary="List users (admin only)")
def list_users(
    db: Session = Depends(get_db), _admin: User = Depends(require_admin)
) -> list[UserPublic]:
    """List every platform user (password hashes are never included)."""
    users = db.scalars(
        select(User).options(selectinload(User.role)).order_by(User.id)
    ).all()
    return [_to_public(user) for user in users]


@router.post(
    "",
    response_model=UserPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create a user (admin only)",
)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> UserPublic:
    """Create a user with a bcrypt-hashed password."""
    if db.scalar(select(User).where(User.email == payload.email)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Email already registered: {payload.email}",
        )
    role = db.scalar(select(Role).where(Role.name == payload.role))
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown role: {payload.role}",
        )
    user = User(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
        is_active=payload.is_active,
        role_id=role.id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _to_public(user)


@router.patch(
    "/{user_id}/activation",
    response_model=UserPublic,
    summary="Activate or deactivate a user (admin only)",
)
def set_user_activation(
    user_id: int,
    payload: UserActivationUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> UserPublic:
    """Enable or disable an account; deactivated users cannot login."""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User not found: {user_id}",
        )
    if user.id == admin.id and not payload.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admins cannot deactivate their own account.",
        )
    user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    return _to_public(user)