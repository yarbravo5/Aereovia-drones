"""Supply request lifecycle tests (Phase 4).

Covers the acceptance criteria of the requests task:

- invalid transitions are rejected (409) before any state change, even
  for authenticated users with the right permissions;
- the status history of every request is consultable and complete
  (creation entry plus one entry per transition, with actor and notes);
- role permissions gate the create endpoint and every transition, and
  cancellation additionally requires ownership;
- items are validated against the medicines catalog and the destination
  against the seeded locations.
"""

import pytest
from fastapi.testclient import TestClient
from httpx import Response

from app.domain.rules.request_flow import (
    REQUEST_STATUS_FLOW,
    REQUEST_STATUSES,
    TERMINAL_STATUSES,
    can_transition,
)
from app.modules.auth.permissions import (
    REQUESTS_CANCEL,
    REQUESTS_CREATE,
    role_has_permission,
)
from conftest import auth_headers, login_token

PLANNER_EMAIL = "planner.request@test.aereovia.local"
PLANNER_PASSWORD = "planner-request-password"


def create_user_token(
    api_client: TestClient,
    admin_token: str,
    email: str,
    password: str,
    full_name: str,
    role: str,
) -> str:
    """Create a user through the admin API and return its login token."""
    response = api_client.post(
        "/api/v1/users",
        json={
            "email": email,
            "password": password,
            "full_name": full_name,
            "role": role,
        },
        headers=auth_headers(admin_token),
    )
    assert response.status_code == 201, response.text
    return login_token(api_client, email, password)


@pytest.fixture()
def planner_token(api_client: TestClient, admin_token: str) -> str:
    """Valid JWT for a planner user (approve + plan transitions)."""
    return create_user_token(
        api_client,
        admin_token,
        PLANNER_EMAIL,
        PLANNER_PASSWORD,
        "Test Planner",
        "planner",
    )


@pytest.fixture()
def second_requester_token(api_client: TestClient, admin_token: str) -> str:
    """Valid JWT for a second requester (ownership tests)."""
    return create_user_token(
        api_client,
        admin_token,
        "requester.two@test.aereovia.local",
        "requester-two-password",
        "Second Requester",
        "requester",
    )


@pytest.fixture()
def medicine_ids(api_client: TestClient, admin_token: str) -> list[int]:
    """Two catalog medicines created through the inventory API."""
    ids: list[int] = []
    for code in ("MED-T01", "MED-T02"):
        response = api_client.post(
            "/api/v1/inventory/medicines",
            json={
                "code": code,
                "name": f"Test medicine {code}",
                "category": "Test",
                "presentation": "Caja x 10",
                "unit": "caja",
                "unit_weight_kg": 0.1,
                "expiry_date": "2027-12-31",
                "supplier": "TestLab",
                "storage": "ambient",
            },
            headers=auth_headers(admin_token),
        )
        assert response.status_code == 201, response.text
        ids.append(response.json()["id"])
    return ids


@pytest.fixture()
def destination_id(api_client: TestClient, admin_token: str) -> int:
    """Id of the seeded 'destino' location."""
    response = api_client.get(
        "/api/v1/inventory/locations", headers=auth_headers(admin_token)
    )
    assert response.status_code == 200, response.text
    destino = next(l for l in response.json() if l["type"] == "destino")
    return destino["id"]


def create_request(
    api_client: TestClient,
    token: str,
    destination_id: int,
    items: list[dict],
    priority: str = "medium",
    notes: str | None = None,
) -> dict:
    """Create a request through the API (asserts 201) and returns its body."""
    response = api_client.post(
        "/api/v1/requests",
        json={
            "destination_id": destination_id,
            "priority": priority,
            "items": items,
            "notes": notes,
        },
        headers=auth_headers(token),
    )
    assert response.status_code == 201, response.text
    return response.json()


def transition(
    api_client: TestClient,
    token: str,
    request_id: int,
    to_status: str,
    notes: str | None = None,
) -> Response:
    return api_client.post(
        f"/api/v1/requests/{request_id}/transitions",
        json={"to_status": to_status, "notes": notes},
        headers=auth_headers(token),
    )


def history(api_client: TestClient, token: str, request_id: int) -> list:
    response = api_client.get(
        f"/api/v1/requests/{request_id}/history", headers=auth_headers(token)
    )
    assert response.status_code == 200, response.text
    return response.json()


# ------------------------------------------------------------------- auth


def test_requests_require_authentication(api_client: TestClient) -> None:
    assert api_client.get("/api/v1/requests").status_code == 401
    assert api_client.post("/api/v1/requests", json={}).status_code == 401
    assert api_client.get("/api/v1/requests/1/history").status_code == 401
    assert (
        api_client.post("/api/v1/requests/1/transitions", json={}).status_code == 401
    )


# ----------------------------------------------------------------- create


def test_create_request_persists_with_items_and_creation_entry(
    api_client: TestClient,
    regular_token: str,
    medicine_ids: list[int],
    destination_id: int,
) -> None:
    body = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[
            {"medicine_id": medicine_ids[0], "quantity": 10},
            {"medicine_id": medicine_ids[1], "quantity": 5},
        ],
        priority="urgent",
        notes="Pedido de prueba",
    )
    assert body["code"].startswith("SOL-")
    assert body["status"] == "pendiente"
    assert body["priority"] == "urgent"
    assert body["notes"] == "Pedido de prueba"
    assert body["requester_email"] == "requester@test.aereovia.local"
    assert body["destination_name"].startswith("Hospital Test Destino")
    assert len(body["items"]) == 2
    assert body["items"][0]["medicine_code"] == "MED-T01"
    assert body["items"][0]["quantity"] == 10

    entries = history(api_client, regular_token, body["id"])
    assert len(entries) == 1
    assert entries[0]["from_status"] is None
    assert entries[0]["to_status"] == "pendiente"
    assert entries[0]["user_email"] == "requester@test.aereovia.local"


def test_create_request_with_unknown_medicine_returns_404(
    api_client: TestClient, regular_token: str, medicine_ids: list[int], destination_id: int
) -> None:
    ghost = 9999
    response = api_client.post(
        "/api/v1/requests",
        json={
            "destination_id": destination_id,
            "priority": "low",
            "items": [
                {"medicine_id": medicine_ids[0], "quantity": 1},
                {"medicine_id": ghost, "quantity": 2},
            ],
        },
        headers=auth_headers(regular_token),
    )
    assert response.status_code == 404
    assert str(ghost) in response.json()["detail"]


def test_create_request_with_duplicate_medicines_returns_422(
    api_client: TestClient, regular_token: str, medicine_ids: list[int], destination_id: int
) -> None:
    response = api_client.post(
        "/api/v1/requests",
        json={
            "destination_id": destination_id,
            "priority": "low",
            "items": [
                {"medicine_id": medicine_ids[0], "quantity": 1},
                {"medicine_id": medicine_ids[0], "quantity": 2},
            ],
        },
        headers=auth_headers(regular_token),
    )
    assert response.status_code == 422
    assert "Duplicate" in response.json()["detail"]


def test_create_request_validates_destination(
    api_client: TestClient, regular_token: str, medicine_ids: list[int], admin_token: str
) -> None:
    locations = api_client.get(
        "/api/v1/inventory/locations", headers=auth_headers(admin_token)
    ).json()
    origen = next(l for l in locations if l["type"] == "origen")

    unknown = api_client.post(
        "/api/v1/requests",
        json={
            "destination_id": 9999,
            "priority": "low",
            "items": [{"medicine_id": medicine_ids[0], "quantity": 1}],
        },
        headers=auth_headers(regular_token),
    )
    assert unknown.status_code == 404

    wrong_type = api_client.post(
        "/api/v1/requests",
        json={
            "destination_id": origen["id"],
            "priority": "low",
            "items": [{"medicine_id": medicine_ids[0], "quantity": 1}],
        },
        headers=auth_headers(regular_token),
    )
    assert wrong_type.status_code == 422
    assert "destino" in wrong_type.json()["detail"]


def test_create_request_requires_create_permission(
    api_client: TestClient, keeper_token: str, medicine_ids: list[int], destination_id: int
) -> None:
    """The warehouse keeper holds inventory:write but not requests:create."""
    response = api_client.post(
        "/api/v1/requests",
        json={
            "destination_id": destination_id,
            "priority": "low",
            "items": [{"medicine_id": medicine_ids[0], "quantity": 1}],
        },
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 403


# ------------------------------------------------------------- lifecycle


def test_full_lifecycle_happy_path(
    api_client: TestClient,
    regular_token: str,
    planner_token: str,
    keeper_token: str,
    medicine_ids: list[int],
    destination_id: int,
) -> None:
    request = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[0], "quantity": 8}],
    )
    request_id = request["id"]

    # planner approves and plans; warehouse keeper dispatches and receives.
    approve = transition(api_client, planner_token, request_id, "aprobada")
    assert approve.status_code == 200
    assert approve.json()["status"] == "aprobada"

    plan = transition(api_client, planner_token, request_id, "en_planificacion")
    assert plan.status_code == 200

    dispatch = transition(api_client, keeper_token, request_id, "en_transporte")
    assert dispatch.status_code == 200

    receive = transition(api_client, keeper_token, request_id, "recibida")
    assert receive.status_code == 200
    assert receive.json()["status"] == "recibida"

    entries = history(api_client, regular_token, request_id)
    assert [entry["to_status"] for entry in entries] == [
        "pendiente",
        "aprobada",
        "en_planificacion",
        "en_transporte",
        "recibida",
    ]
    assert [entry["from_status"] for entry in entries] == [
        None,
        "pendiente",
        "aprobada",
        "en_planificacion",
        "en_transporte",
    ]
    assert entries[1]["user_email"] == PLANNER_EMAIL
    assert entries[4]["user_email"] == "keeper@test.aereovia.local"


def test_invalid_transition_is_rejected_with_409(
    api_client: TestClient,
    regular_token: str,
    planner_token: str,
    keeper_token: str,
    medicine_ids: list[int],
    destination_id: int,
) -> None:
    """Skipping steps, repeating the current status or leaving a terminal
    state is rejected by the backend even for users that would otherwise
    hold the required permission (the 409 precedes the role check)."""
    request = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[0], "quantity": 1}],
    )
    request_id = request["id"]

    # skip steps: pendiente -> en_transporte (rejected before permissions)
    skip = transition(api_client, regular_token, request_id, "en_transporte")
    assert skip.status_code == 409
    assert "Invalid transition" in skip.json()["detail"]

    # self-transition: pendiente -> pendiente
    same = transition(api_client, regular_token, request_id, "pendiente")
    assert same.status_code == 409

    # advance with the right actors to a terminal state
    assert (
        transition(api_client, planner_token, request_id, "aprobada").status_code
        == 200
    )
    assert (
        transition(api_client, planner_token, request_id, "en_planificacion").status_code
        == 200
    )
    assert (
        transition(api_client, keeper_token, request_id, "en_transporte").status_code
        == 200
    )
    assert (
        transition(api_client, keeper_token, request_id, "recibida").status_code == 200
    )

    # terminal state: recibida cannot move anywhere anymore
    after_terminal = transition(api_client, regular_token, request_id, "cancelada")
    assert after_terminal.status_code == 409

    # the failed transitions left no spurious history entries
    entries = history(api_client, regular_token, request_id)
    assert [entry["to_status"] for entry in entries] == [
        "pendiente",
        "aprobada",
        "en_planificacion",
        "en_transporte",
        "recibida",
    ]


def test_unknown_target_status_is_422(
    api_client: TestClient, regular_token: str, medicine_ids: list[int], destination_id: int
) -> None:
    request = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[0], "quantity": 1}],
    )
    response = transition(api_client, regular_token, request["id"], "aprobate")
    assert response.status_code == 422


# ---------------------------------------------------------- permissions


def test_transition_permissions_by_role(
    api_client: TestClient,
    regular_token: str,
    planner_token: str,
    keeper_token: str,
    medicine_ids: list[int],
    destination_id: int,
) -> None:
    """The requester cannot approve; the planner cannot dispatch."""
    request = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[0], "quantity": 1}],
    )
    request_id = request["id"]

    requester_approves = transition(api_client, regular_token, request_id, "aprobada")
    assert requester_approves.status_code == 403

    planner_approves = transition(api_client, planner_token, request_id, "aprobada")
    assert planner_approves.status_code == 200

    planner_plans = transition(api_client, planner_token, request_id, "en_planificacion")
    assert planner_plans.status_code == 200

    # valid move from en_planificacion, but the planner lacks dispatch
    planner_dispatches = transition(
        api_client, planner_token, request_id, "en_transporte"
    )
    assert planner_dispatches.status_code == 403

    keeper_dispatches = transition(
        api_client, keeper_token, request_id, "en_transporte"
    )
    assert keeper_dispatches.status_code == 200


def test_cancellation_ownership_rules(
    api_client: TestClient,
    regular_token: str,
    second_requester_token: str,
    admin_token: str,
    medicine_ids: list[int],
    destination_id: int,
) -> None:
    """A requester cancels its own request; another requester cannot; the
    admin (wildcard) can cancel anything without owning it."""
    own = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[0], "quantity": 1}],
    )
    foreign = create_request(
        api_client,
        second_requester_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[1], "quantity": 1}],
    )

    other_cancels = transition(
        api_client, regular_token, foreign["id"], "cancelada"
    )
    assert other_cancels.status_code == 403
    assert foreign["code"] in other_cancels.json()["detail"]

    own_cancel = transition(
        api_client, regular_token, own["id"], "cancelada", notes="ya no se necesita"
    )
    assert own_cancel.status_code == 200
    assert own_cancel.json()["status"] == "cancelada"

    admin_cancels = transition(
        api_client, admin_token, foreign["id"], "cancelada"
    )
    assert admin_cancels.status_code == 200
    assert admin_cancels.json()["status"] == "cancelada"

    entries = history(api_client, regular_token, own["id"])
    assert entries[-1]["to_status"] == "cancelada"
    assert entries[-1]["notes"] == "ya no se necesita"


# -------------------------------------------------------- list / detail


def test_list_requests_with_status_filter(
    api_client: TestClient,
    regular_token: str,
    planner_token: str,
    medicine_ids: list[int],
    destination_id: int,
) -> None:
    first = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[0], "quantity": 1}],
    )
    second = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[1], "quantity": 1}],
    )
    assert (
        transition(api_client, planner_token, second["id"], "aprobada").status_code
        == 200
    )

    pendientes = api_client.get(
        "/api/v1/requests", params={"status": "pendiente"}, headers=auth_headers(regular_token)
    )
    assert pendientes.status_code == 200
    assert [r["id"] for r in pendientes.json()] == [first["id"]]

    aprobadas = api_client.get(
        "/api/v1/requests", params={"status": "aprobada"}, headers=auth_headers(regular_token)
    )
    assert [r["id"] for r in aprobadas.json()] == [second["id"]]

    unknown = api_client.get(
        "/api/v1/requests", params={"status": "ghost"}, headers=auth_headers(regular_token)
    )
    assert unknown.status_code == 422

    everything = api_client.get(
        "/api/v1/requests", headers=auth_headers(regular_token)
    )
    assert len(everything.json()) == 2


def test_list_requests_priority_filter(
    api_client: TestClient,
    regular_token: str,
    medicine_ids: list[int],
    destination_id: int,
) -> None:
    """The priority filter selects by value and rejects unknown ones (422)."""
    urgent = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[0], "quantity": 1}],
        priority="urgent",
    )
    low = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[1], "quantity": 1}],
        priority="low",
    )

    urgents = api_client.get(
        "/api/v1/requests",
        params={"priority": "urgent"},
        headers=auth_headers(regular_token),
    )
    assert urgents.status_code == 200
    assert [r["id"] for r in urgents.json()] == [urgent["id"]]

    lows = api_client.get(
        "/api/v1/requests",
        params={"priority": "low"},
        headers=auth_headers(regular_token),
    )
    assert [r["id"] for r in lows.json()] == [low["id"]]

    unknown = api_client.get(
        "/api/v1/requests",
        params={"priority": "urgnt"},
        headers=auth_headers(regular_token),
    )
    assert unknown.status_code == 422
    assert "urgnt" in unknown.json()["detail"]


def test_request_not_found_is_404(
    api_client: TestClient, regular_token: str
) -> None:
    assert (
        api_client.get("/api/v1/requests/9999", headers=auth_headers(regular_token)).status_code
        == 404
    )
    assert (
        api_client.get(
            "/api/v1/requests/9999/history", headers=auth_headers(regular_token)
        ).status_code
        == 404
    )
    assert (
        transition(api_client, regular_token, 9999, "aprobada").status_code == 404
    )


def test_history_notes_are_preserved(
    api_client: TestClient,
    regular_token: str,
    planner_token: str,
    medicine_ids: list[int],
    destination_id: int,
) -> None:
    request = create_request(
        api_client,
        regular_token,
        destination_id,
        items=[{"medicine_id": medicine_ids[0], "quantity": 3}],
    )
    transition(
        api_client, planner_token, request["id"], "aprobada", notes="aprobada por UCI"
    )
    entries = history(api_client, regular_token, request["id"])
    assert entries[-1]["notes"] == "aprobada por UCI"
    assert entries[-1]["user_email"] == PLANNER_EMAIL


# ------------------------------------------------- domain rules (pure)


def test_state_machine_rules() -> None:
    """The pure flow map: every allowed move, no skipped steps, terminals."""
    for current, targets in REQUEST_STATUS_FLOW.items():
        assert current in REQUEST_STATUSES
        for target in targets:
            assert can_transition(current, target)
            # no transition may point back to a previous state
            assert current not in REQUEST_STATUS_FLOW[target]

    assert not can_transition("pendiente", "en_transporte")
    assert not can_transition("pendiente", "recibida")
    assert not can_transition("pendiente", "pendiente")
    for terminal in TERMINAL_STATUSES:
        assert REQUEST_STATUS_FLOW[terminal] == frozenset()
        assert not can_transition(terminal, "cancelada")
        assert not can_transition(terminal, "aprobada")

    # unknown statuses can never transition
    assert not can_transition("ghost", "aprobada")


def test_permission_matrix_additions() -> None:
    """Phase 4 actions land on the expected roles (matrix contract)."""
    assert role_has_permission("requester", REQUESTS_CREATE)
    assert role_has_permission("requester", REQUESTS_CANCEL)
    assert not role_has_permission("planner", REQUESTS_CREATE)
    assert not role_has_permission("planner", REQUESTS_CANCEL)
    assert not role_has_permission("warehouse_keeper", REQUESTS_CREATE)
    assert not role_has_permission("auditor", REQUESTS_CREATE)
    assert not role_has_permission("requester", "requests:approve")
    assert not role_has_permission("warehouse_keeper", "requests:approve")