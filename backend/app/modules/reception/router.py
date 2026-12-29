"""reception module (placeholder).

Prepared for Fase 8 of the roadmap. Models, schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/reception", tags=["reception"])


@router.get("/", summary="List receptions (not implemented yet)")
def list_reception() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'reception' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )