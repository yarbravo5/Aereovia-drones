"""auth module (placeholder).

Prepared for Fase 2 of the roadmap. Models, schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/", summary="List authentication (not implemented yet)")
def list_auth() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'auth' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )