"""simulation module (placeholder).

Prepared for Fase 7 of the roadmap. Models, schemas, repositories and
services will be added progressively. WebSocket updates for live telemetry are planned for this module.
See docs/development/roadmap.md for details.
"""

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/simulation", tags=["simulation"])


@router.get("/", summary="List simulation sessions (not implemented yet)")
def list_simulation() -> None:
    """Honest placeholder: responds 501 until the module is implemented."""
    raise HTTPException(
        status_code=501,
        detail=(
            "Module 'simulation' is not implemented in this phase. "
            "See docs/development/roadmap.md."
        ),
    )