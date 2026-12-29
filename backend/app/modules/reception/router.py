"""reception module (placeholder).

Prepared for Fase 8 of the roadmap. Models, schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, Depends, HTTPException

from app.modules.auth.dependencies import get_current_user

router = APIRouter(
    prefix="/reception",
    tags=["reception"],
    # Phase 2: every endpoint requires a valid JWT (401 without one);
    # the 501 placeholders below only apply to authenticated callers.
    dependencies=[Depends(get_current_user)],
)


@router.get("/", summary="List receptions (not implemented yet)")
def list_reception() -> None:
    """Honest placeholder: 401 without a valid token; 501 otherwise."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'reception' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )