"""Reusable auth dependencies for endpoint protection (Phase 2).

Import from any module router:

- get_current_user: 401 without/invalid Bearer token; returns the User.
- require_admin:    403 unless the caller's role is admin.
- require_permission(action): matrix-backed gate (see permissions.py)
  for fine-grained rules in later phases.
"""

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.modules.auth.permissions import ADMIN_ROLE, role_has_permission
from app.modules.auth.security import decode_access_token
from app.modules.users.models import User

bearer_scheme = HTTPBearer(auto_error=False)

INVALID_TOKEN = "Could not validate credentials."
FORBIDDEN = "Insufficient permissions for this operation."


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the authenticated user from the Bearer token (401 otherwise)."""
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=INVALID_TOKEN,
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError, TypeError):
        raise unauthorized from None
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise unauthorized
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    """Restrict an endpoint to the admin role (403 otherwise)."""
    if user.role.name != ADMIN_ROLE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail=FORBIDDEN
        )
    return user


def require_permission(action: str):
    """Build an endpoint dependency that requires a matrix permission."""

    def checker(user: User = Depends(get_current_user)) -> User:
        if not role_has_permission(user.role.name, action):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail=FORBIDDEN
            )
        return user

    return checker