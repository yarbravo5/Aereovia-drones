"""routes module (placeholder).

Prepared for Fase 6 of the roadmap. Models, schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/routes", tags=["routes"])


@router.get("/", summary="List routes (not implemented yet)")
def list_routes() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'routes' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )