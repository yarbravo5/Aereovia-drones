"""auth module schemas (Phase 2): login request and JWT envelope."""

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    """Credentials accepted by POST /auth/login."""

    email: str = Field(max_length=255)
    password: str = Field(max_length=128)


class Token(BaseModel):
    """JWT access token envelope."""

    access_token: str
    token_type: str = Field(default="bearer")


class TokenPayload(BaseModel):
    """Claims issued inside every access token of this API."""

    sub: str
    user_id: int
    email: str
    role: str
    iat: int
    exp: int