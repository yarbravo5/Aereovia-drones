"""users module schemas (Phase 2).

Public representations never include the password hash.
"""

from pydantic import BaseModel, Field


class UserPublic(BaseModel):
    """Public representation of a platform user."""

    id: int
    email: str
    full_name: str
    is_active: bool
    role: str


class UserCreate(BaseModel):
    """Payload for creating a user (admin only).

    The password travels once in plaintext over the request body and is
    hashed with bcrypt before persisting.
    """

    email: str = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=120)
    role: str = Field(max_length=60)
    is_active: bool = True


class UserActivationUpdate(BaseModel):
    """Payload for activating/deactivating a user (admin only)."""

    is_active: bool