"""missions module (placeholder).

Prepared for Fase 6 of the roadmap. Models, schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/missions", tags=["missions"])


@router.get("/", summary="List missions (not implemented yet)")
def list_missions() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'missions' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )