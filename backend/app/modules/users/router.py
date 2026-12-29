"""users module (placeholder).

Prepared for Fase 2 of the roadmap. Models are defined in `models.py`; schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/", summary="List users (not implemented yet)")
def list_users() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'users' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )