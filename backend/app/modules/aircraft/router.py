"""aircraft module (placeholder).

Prepared for Fase 5 of the roadmap. Models, schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/aircraft", tags=["aircraft"])


@router.get("/", summary="List aircraft (not implemented yet)")
def list_aircraft() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'aircraft' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )