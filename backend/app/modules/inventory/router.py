"""inventory module (placeholder).

Prepared for Fase 3 of the roadmap. Models, schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/inventory", tags=["inventory"])


@router.get("/", summary="List medicines and inventory (not implemented yet)")
def list_inventory() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'inventory' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )