"""users module schemas (Phase 2).

Public representations never include the password hash.
"""

from pydantic import BaseModel


class UserPublic(BaseModel):
    """Public representation of a platform user."""

    id: int
    email: str
    full_name: str
    is_active: bool
    role: str