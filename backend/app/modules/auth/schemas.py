"""Auth module schemas (prepared for Phase 2 - JWT authentication)."""

from pydantic import BaseModel, Field


class Token(BaseModel):
    """JWT access token envelope."""

    access_token: str
    token_type: str = Field(default="bearer")


class TokenPayload(BaseModel):
    """Decoded JWT claims."""

    sub: str
    role: str
    exp: int