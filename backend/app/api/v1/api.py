"""API v1 router aggregation.

Every functional module registers its router here. Operational routers
require a valid JWT (401 otherwise; see app/modules/auth/dependencies.py);
modules still in construction keep honest 501 placeholders for
authenticated calls (see docs/development/roadmap.md).
"""

from fastapi import APIRouter

from app.api.v1 import health
from app.modules.aircraft.router import router as aircraft_router
from app.modules.auth.router import router as auth_router
from app.modules.inventory.router import router as inventory_router
from app.modules.missions.router import router as missions_router
from app.modules.reception.router import router as reception_router
from app.modules.reports.router import router as reports_router
from app.modules.requests.router import router as requests_router
from app.modules.routes.router import router as routes_router
from app.modules.simulation.router import router as simulation_router
from app.modules.users.router import router as users_router

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth_router)
api_router.include_router(users_router)
api_router.include_router(inventory_router)
api_router.include_router(requests_router)
api_router.include_router(aircraft_router)
api_router.include_router(routes_router)
api_router.include_router(missions_router)
api_router.include_router(simulation_router)
api_router.include_router(reception_router)
api_router.include_router(reports_router)