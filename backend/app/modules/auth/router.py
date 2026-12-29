"""auth module: JWT login and token introspection (Phase 2).

POST /api/v1/auth/login  -> exchange email + password for a signed JWT
GET  /api/v1/auth/me     -> identity of the token holder

Passwords are verified with bcrypt (never stored in plaintext). Login
failures return a generic 401 that does not reveal whether the email or
the password was wrong; inactive users fail the same way.
"""

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.modules.auth.schemas import LoginRequest, Token
from app.modules.auth.security import (
    create_access_token,
    decode_access_token,
    pwd_context,
    verify_password,
)
from app.modules.users.models import User
from app.modules.users.schemas import UserPublic

router = APIRouter(prefix="/auth", tags=["auth"])

# Bearer scheme for the OpenAPI docs. auto_error is disabled so a missing
# header produces our own 401 (instead of the default 403).
bearer_scheme = HTTPBearer(auto_error=False)

INVALID_CREDENTIALS = "Incorrect email or password."
INVALID_TOKEN = "Could not validate credentials."


@router.post("/login", response_model=Token, summary="Login with email and password")
def login(credentials: LoginRequest, db: Session = Depends(get_db)) -> Token:
    """Exchange valid credentials for a signed JWT access token."""
    user = db.scalar(select(User).where(User.email == credentials.email))
    if user is None:
        # Burn the same time a real verification would, so the response
        # timing does not reveal whether the account exists.
        pwd_context.dummy_verify()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS,
            headers={"WWW-Authenticate": "Bearer"},
        )
    # Verify the password first so inactive accounts take exactly the same
    # time as wrong-password attempts (no timing oracle).
    password_ok = verify_password(credentials.password, user.hashed_password)
    if not password_ok or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS,
            headers={"WWW-Authenticate": "Bearer"},
        )
    return Token(access_token=create_access_token(user))


def _current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the authenticated user from the Bearer token.

    Reusable dependency: later phases can protect endpoints by depending
    on it directly.
    """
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


@router.get("/me", response_model=UserPublic, summary="Current authenticated user")
def read_current_user(current_user: User = Depends(_current_user)) -> UserPublic:
    """Identity of the token holder (never exposes the password hash)."""
    return UserPublic(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        is_active=current_user.is_active,
        role=current_user.role.name,
    )