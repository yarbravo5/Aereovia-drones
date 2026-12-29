"""reports module (placeholder).

Prepared for Fase 9 of the roadmap. Models, schemas, repositories and
services will be added progressively.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/", summary="List reports and indicators (not implemented yet)")
def list_reports() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'reports' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )