"""Supply request state machine (Phase 4).

Pure, framework-agnostic rules for the request lifecycle:

    pendiente -> aprobada -> en_planificacion -> en_transporte -> recibida

Every non-terminal state may also move to `cancelada`; `recibida` and
`cancelada` are terminal: no transition leaves them.

The API layer (app/modules/requests) applies these rules so the flow is
validated in the BACKEND, never only in the UI. Role permissions are
mapped per transition in the requests module; the auth permission
matrix (app/modules/auth/permissions.py) stays the single source of
truth for who holds which action.
"""

REQUEST_STATUSES: tuple[str, ...] = (
    "pendiente",
    "aprobada",
    "en_planificacion",
    "en_transporte",
    "recibida",
    "cancelada",
)

INITIAL_STATUS = "pendiente"

TERMINAL_STATUSES = frozenset({"recibida", "cancelada"})

REQUEST_STATUS_FLOW: dict[str, frozenset[str]] = {
    "pendiente": frozenset({"aprobada", "cancelada"}),
    "aprobada": frozenset({"en_planificacion", "cancelada"}),
    "en_planificacion": frozenset({"en_transporte", "cancelada"}),
    "en_transporte": frozenset({"recibida", "cancelada"}),
    "recibida": frozenset(),
    "cancelada": frozenset(),
}


def can_transition(current: str, target: str) -> bool:
    """True when the flow allows moving from `current` to `target`."""
    return target in REQUEST_STATUS_FLOW.get(current, frozenset())