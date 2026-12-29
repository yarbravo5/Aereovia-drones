"""Password hashing and JWT utilities for the auth module.

Security notes:

- Passwords are hashed with bcrypt (passlib). Plaintext passwords are
  never stored, returned by the API or logged.
- Bcrypt only processes the first 72 bytes of a secret: inputs are UTF-8
  encoded and truncated to that limit before hashing and verifying, so
  both sides behave identically (bcrypt 5.x raises ValueError on longer
  inputs instead of truncating silently).
- Tokens are signed with the configured algorithm and secret
  (settings.jwt_secret_key / jwt_algorithm). Production deployments must
  provide a strong random secret (>= 32 bytes) via the environment.
"""

import datetime as dt
from typing import Any

import jwt
from passlib.context import CryptContext

from app.core.config import get_settings
from app.modules.users.models import User

# Bcrypt processes at most 72 input bytes; truncation is explicit so that
# hashing and verification stay consistent.
_BCRYPT_MAX_BYTES = 72

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def _bcrypt_input(password: str) -> bytes:
    """Encode a password as UTF-8 bytes truncated to bcrypt's limit."""
    return password.encode("utf-8")[:_BCRYPT_MAX_BYTES]


def hash_password(password: str) -> str:
    """Hash a plaintext password with bcrypt (user creation / seeds)."""
    return pwd_context.hash(_bcrypt_input(password))


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Check a plaintext password against a stored bcrypt hash."""
    try:
        return pwd_context.verify(_bcrypt_input(plain_password), hashed_password)
    except (ValueError, TypeError):
        # Malformed stored hashes must never authenticate.
        return False


def create_access_token(user: User) -> str:
    """Issue the signed JWT for a user (sub, user_id, email, role, exp)."""
    settings = get_settings()
    now = dt.datetime.now(dt.UTC)
    expires_at = now + dt.timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": str(user.id),
        "user_id": user.id,
        "email": user.email,
        "role": user.role.name,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT; raises jwt.InvalidTokenError if invalid."""
    settings = get_settings()
    return jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])