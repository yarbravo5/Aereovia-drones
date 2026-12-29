"""requests module (placeholder).

Prepared for Fase 4 of the roadmap. Models, schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/requests", tags=["requests"])


@router.get("/", summary="List supply requests (not implemented yet)")
def list_requests() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'requests' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )