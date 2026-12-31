"""Role permission matrix (Phase 2+).

Single source of truth for role-based authorization. Role names are the
physical (English, lowercase) counterparts of the ER model roles
(docs/database/entity-relationship.md):

    admin            -> Administrador (full access)
    planner          -> Planificador
    warehouse_keeper -> Almacenista
    auditor          -> Auditor
    requester        -> Solicitante

Rules:

- "*" grants every action (reserved for admin).
- An action not listed for a role is denied.
- Operational permissions are attached to each role as its roadmap phase
  lands; until then non-admin roles authenticate but get 403 on
  admin-only routes.

The seeds (database/seeds/, Phase 2) must create these exact role names.
"""

ALL_PERMISSIONS = "*"

ADMIN_ROLE = "admin"
PLANNER_ROLE = "planner"
WAREHOUSE_KEEPER_ROLE = "warehouse_keeper"
AUDITOR_ROLE = "auditor"
REQUESTER_ROLE = "requester"

KNOWN_ROLES = frozenset(
    {
        ADMIN_ROLE,
        PLANNER_ROLE,
        WAREHOUSE_KEEPER_ROLE,
        AUDITOR_ROLE,
        REQUESTER_ROLE,
    }
)

# Actions recognized so far. Extend as new phases add endpoints.
USERS_READ = "users:read"
USERS_CREATE = "users:create"
USERS_ACTIVATE = "users:activate"
# Phase 3: medicines catalog, stock levels, audit movements, alerts.
INVENTORY_READ = "inventory:read"
INVENTORY_WRITE = "inventory:write"
# Phase 4: supply request lifecycle. One action per transition so this
# matrix stays the single source of truth for who can move the flow.
REQUESTS_READ = "requests:read"
REQUESTS_CREATE = "requests:create"
REQUESTS_APPROVE = "requests:approve"      # pendiente -> aprobada
REQUESTS_PLAN = "requests:plan"            # aprobada -> en_planificacion
REQUESTS_DISPATCH = "requests:dispatch"    # en_planificacion -> en_transporte
REQUESTS_RECEIVE = "requests:receive"      # en_transporte -> recibida
REQUESTS_CANCEL = "requests:cancel"        # active states -> cancelada

ROLE_PERMISSIONS: dict[str, frozenset[str]] = {
    ADMIN_ROLE: frozenset({ALL_PERMISSIONS}),
    # Phase 3 (inventory): the warehouse keeper manages stock; every
    # operational role keeps read visibility for its own workflow.
    # Phase 4 (requests): the planner approves and plans requests, the
    # warehouse keeper dispatches and receives them, the requester
    # creates them and cancels its own (ownership enforced in the
    # requests module), the auditor reads the whole flow.
    PLANNER_ROLE: frozenset(
        {INVENTORY_READ, REQUESTS_READ, REQUESTS_APPROVE, REQUESTS_PLAN}
    ),
    WAREHOUSE_KEEPER_ROLE: frozenset(
        {
            INVENTORY_READ,
            INVENTORY_WRITE,
            REQUESTS_READ,
            REQUESTS_DISPATCH,
            REQUESTS_RECEIVE,
        }
    ),
    AUDITOR_ROLE: frozenset({INVENTORY_READ, REQUESTS_READ}),
    REQUESTER_ROLE: frozenset(
        {INVENTORY_READ, REQUESTS_READ, REQUESTS_CREATE, REQUESTS_CANCEL}
    ),
}


def role_has_permission(role: str, action: str) -> bool:
    """Check a role against the permission matrix ("*" = everything)."""
    granted = ROLE_PERMISSIONS.get(role, frozenset())
    return ALL_PERMISSIONS in granted or action in granted