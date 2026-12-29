"""Integration tests for the inventory module (Phase 3).

Covers the acceptance criteria:
- create / update / delete persist and are visible through the API;
- every stock change leaves an auditable movement (who, what, how much,
  when) and the ledger reconstructs the current stock;
- GET /inventory/alerts returns the low / out-of-stock levels;
- search and filters work on medicines, stock and movements.
"""

from typing import Any

from fastapi.testclient import TestClient

from conftest import auth_headers

ORIGIN = "Bodega Test Origen"


def _medicine_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "code": "MED-100",
        "name": "Test Medicine",
        "category": "Analgesico",
        "presentation": "Caja x 10 tabletas",
        "unit": "caja",
        "unit_weight_kg": "0.100",
        "expiry_date": "2027-12-31",
        "supplier": "Test Supplier",
        "storage": "ambient",
    }
    payload.update(overrides)
    return payload


def _create_medicine(
    client: TestClient, token: str, **overrides: Any
) -> dict[str, Any]:
    response = client.post(
        "/api/v1/inventory/medicines",
        json=_medicine_payload(**overrides),
        headers=auth_headers(token),
    )
    assert response.status_code == 201, response.text
    return response.json()


def _location_id(client: TestClient, token: str, name: str) -> int:
    response = client.get("/api/v1/inventory/locations", headers=auth_headers(token))
    assert response.status_code == 200
    return {location["name"]: location["id"] for location in response.json()}[name]


def _create_stock(
    client: TestClient,
    token: str,
    medicine_id: int,
    quantity: int,
    min_stock: int = 0,
    location_name: str = ORIGIN,
) -> dict[str, Any]:
    response = client.post(
        "/api/v1/inventory/stock",
        json={
            "medicine_id": medicine_id,
            "location_id": _location_id(client, token, location_name),
            "quantity": quantity,
            "min_stock": min_stock,
        },
        headers=auth_headers(token),
    )
    assert response.status_code == 201, response.text
    return response.json()


def _movement(
    client: TestClient,
    token: str,
    inventory_id: int,
    type_: str,
    quantity: int,
    reason: str | None = None,
):
    body: dict[str, Any] = {
        "inventory_id": inventory_id,
        "type": type_,
        "quantity": quantity,
    }
    if reason is not None:
        body["reason"] = reason
    return client.post(
        "/api/v1/inventory/movements", json=body, headers=auth_headers(token)
    )


def _movements(client: TestClient, token: str, **params: Any) -> list[dict[str, Any]]:
    response = client.get(
        "/api/v1/inventory/movements",
        params=params,
        headers=auth_headers(token),
    )
    assert response.status_code == 200, response.text
    return response.json()


# ------------------------------------------------------------------ auth


def test_medicines_require_authentication(api_client: TestClient) -> None:
    response = api_client.get("/api/v1/inventory/medicines")
    assert response.status_code == 401


def test_reads_allowed_for_every_operational_role(
    api_client: TestClient, regular_token: str
) -> None:
    for path in ("/medicines", "/stock", "/movements", "/alerts", "/locations"):
        response = api_client.get(
            f"/api/v1/inventory{path}", headers=auth_headers(regular_token)
        )
        assert response.status_code == 200, path


def test_writes_forbidden_for_requester(
    api_client: TestClient, regular_token: str
) -> None:
    response = api_client.post(
        "/api/v1/inventory/medicines",
        json=_medicine_payload(),
        headers=auth_headers(regular_token),
    )
    assert response.status_code == 403


def test_writes_allowed_for_warehouse_keeper(
    api_client: TestClient, keeper_token: str
) -> None:
    body = _create_medicine(api_client, keeper_token)
    assert body["code"] == "MED-100"


# ------------------------------------------------------- medicines CRUD


def test_create_medicine_persists(api_client: TestClient, keeper_token: str) -> None:
    created = _create_medicine(api_client, keeper_token, code="MED-200")
    detail = api_client.get(
        f"/api/v1/inventory/medicines/{created['id']}",
        headers=auth_headers(keeper_token),
    )
    assert detail.status_code == 200
    assert detail.json() == created

    listing = api_client.get(
        "/api/v1/inventory/medicines", headers=auth_headers(keeper_token)
    )
    assert [m["code"] for m in listing.json()] == ["MED-200"]


def test_create_medicine_duplicate_code(
    api_client: TestClient, keeper_token: str
) -> None:
    _create_medicine(api_client, keeper_token, code="MED-300")
    response = api_client.post(
        "/api/v1/inventory/medicines",
        json=_medicine_payload(code="MED-300"),
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 409


def test_update_medicine(api_client: TestClient, keeper_token: str) -> None:
    created = _create_medicine(api_client, keeper_token, code="MED-400")
    response = api_client.patch(
        f"/api/v1/inventory/medicines/{created['id']}",
        json={"name": "Nombre Actualizado", "storage": "cold"},
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "Nombre Actualizado"
    assert body["storage"] == "cold"
    assert body["code"] == "MED-400"

    detail = api_client.get(
        f"/api/v1/inventory/medicines/{created['id']}",
        headers=auth_headers(keeper_token),
    ).json()
    assert detail["name"] == "Nombre Actualizado"


def test_update_medicine_not_found(
    api_client: TestClient, keeper_token: str
) -> None:
    response = api_client.patch(
        "/api/v1/inventory/medicines/9999",
        json={"name": "Nombre X"},
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 404


def test_delete_medicine_without_stock(
    api_client: TestClient, keeper_token: str
) -> None:
    created = _create_medicine(api_client, keeper_token, code="MED-500")
    response = api_client.delete(
        f"/api/v1/inventory/medicines/{created['id']}",
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 204
    detail = api_client.get(
        f"/api/v1/inventory/medicines/{created['id']}",
        headers=auth_headers(keeper_token),
    )
    assert detail.status_code == 404


def test_delete_medicine_with_stock_conflict(
    api_client: TestClient, keeper_token: str
) -> None:
    created = _create_medicine(api_client, keeper_token, code="MED-600")
    _create_stock(api_client, keeper_token, created["id"], quantity=10)
    response = api_client.delete(
        f"/api/v1/inventory/medicines/{created['id']}",
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 409


def test_medicine_search_and_filters(
    api_client: TestClient, keeper_token: str
) -> None:
    _create_medicine(
        api_client, keeper_token, code="MED-A1",
        name="Paracetamol Test", category="Analg",
        expiry_date="2027-06-30",
    )
    _create_medicine(
        api_client, keeper_token, code="MED-A2",
        name="Ibuprofeno Test", category="Anti",
        expiry_date="2028-06-30",
    )
    _create_medicine(
        api_client, keeper_token, code="MED-A3",
        name="Insulina Test", category="Anti", storage="cold",
        expiry_date="2027-01-31",
    )

    listing = api_client.get(
        "/api/v1/inventory/medicines",
        params={"q": "paracetamol"},
        headers=auth_headers(keeper_token),
    )
    assert [m["code"] for m in listing.json()] == ["MED-A1"]

    listing = api_client.get(
        "/api/v1/inventory/medicines",
        params={"category": "Anti"},
        headers=auth_headers(keeper_token),
    )
    assert {m["code"] for m in listing.json()} == {"MED-A2", "MED-A3"}

    listing = api_client.get(
        "/api/v1/inventory/medicines",
        params={"storage": "cold"},
        headers=auth_headers(keeper_token),
    )
    assert [m["code"] for m in listing.json()] == ["MED-A3"]

    listing = api_client.get(
        "/api/v1/inventory/medicines",
        params={"expiry_before": "2027-06-30"},
        headers=auth_headers(keeper_token),
    )
    assert {m["code"] for m in listing.json()} == {"MED-A1", "MED-A3"}

    listing = api_client.get(
        "/api/v1/inventory/medicines",
        params={"limit": 2},
        headers=auth_headers(keeper_token),
    )
    assert len(listing.json()) == 2


# ------------------------------------------------------------------ stock


def test_create_stock_registers_initial_movement(
    api_client: TestClient, keeper_token: str
) -> None:
    medicine = _create_medicine(api_client, keeper_token, code="MED-S1")
    stock = _create_stock(
        api_client, keeper_token, medicine["id"], quantity=50, min_stock=10
    )
    assert stock["quantity"] == 50
    assert stock["min_stock"] == 10
    assert stock["is_low"] is False
    assert stock["medicine_code"] == "MED-S1"
    assert stock["location_name"] == ORIGIN

    entries = _movements(api_client, keeper_token, inventory_id=stock["id"])
    assert len(entries) == 1
    entry = entries[0]
    assert entry["type"] == "entrada"
    assert entry["quantity"] == 50
    assert entry["reason"] == "initial stock"
    assert entry["user_email"] == "keeper@test.aereovia.local"
    assert entry["medicine_code"] == "MED-S1"
    assert entry["location_name"] == ORIGIN


def test_create_stock_duplicate_conflict(
    api_client: TestClient, keeper_token: str
) -> None:
    medicine = _create_medicine(api_client, keeper_token, code="MED-S2")
    _create_stock(api_client, keeper_token, medicine["id"], quantity=1)
    response = api_client.post(
        "/api/v1/inventory/stock",
        json={
            "medicine_id": medicine["id"],
            "location_id": _location_id(api_client, keeper_token, ORIGIN),
            "quantity": 5,
            "min_stock": 0,
        },
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 409


def test_create_stock_unknown_references(
    api_client: TestClient, keeper_token: str
) -> None:
    medicine = _create_medicine(api_client, keeper_token, code="MED-S3")
    location_id = _location_id(api_client, keeper_token, ORIGIN)

    response = api_client.post(
        "/api/v1/inventory/stock",
        json={"medicine_id": 9999, "location_id": location_id, "quantity": 1},
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 404

    response = api_client.post(
        "/api/v1/inventory/stock",
        json={"medicine_id": medicine["id"], "location_id": 9999, "quantity": 1},
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 404


def test_stock_low_filter(api_client: TestClient, keeper_token: str) -> None:
    healthy = _create_medicine(api_client, keeper_token, code="MED-F1")
    low = _create_medicine(api_client, keeper_token, code="MED-F2")
    _create_stock(api_client, keeper_token, healthy["id"], quantity=50, min_stock=10)
    _create_stock(api_client, keeper_token, low["id"], quantity=5, min_stock=10)

    listing = api_client.get(
        "/api/v1/inventory/stock",
        params={"low": "true"},
        headers=auth_headers(keeper_token),
    )
    assert [s["medicine_code"] for s in listing.json()] == ["MED-F2"]
    assert listing.json()[0]["is_low"] is True


def test_update_min_stock_threshold(
    api_client: TestClient, keeper_token: str
) -> None:
    medicine = _create_medicine(api_client, keeper_token, code="MED-F3")
    stock = _create_stock(api_client, keeper_token, medicine["id"], quantity=20)
    response = api_client.patch(
        f"/api/v1/inventory/stock/{stock['id']}",
        json={"min_stock": 15},
        headers=auth_headers(keeper_token),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["min_stock"] == 15
    assert body["quantity"] == 20  # thresholds never touch the quantity

    # The threshold change is configuration: no extra ledger entry.
    assert len(_movements(api_client, keeper_token, inventory_id=stock["id"])) == 1


# -------------------------------------------------------------- movements


def test_movements_change_stock_and_ledger_reconstructs(
    api_client: TestClient, keeper_token: str
) -> None:
    medicine = _create_medicine(api_client, keeper_token, code="MED-M1")
    stock = _create_stock(api_client, keeper_token, medicine["id"], quantity=0)

    response = _movement(
        api_client, keeper_token, stock["id"], "entrada", 5, reason="compra demo"
    )
    assert response.status_code == 201, response.text
    response = _movement(api_client, keeper_token, stock["id"], "salida", 3)
    assert response.status_code == 201, response.text
    response = _movement(
        api_client, keeper_token, stock["id"], "ajuste", 10, reason="conteo fisico"
    )
    assert response.status_code == 201, response.text

    detail = api_client.get(
        "/api/v1/inventory/stock",
        params={"medicine_id": medicine["id"]},
        headers=auth_headers(keeper_token),
    ).json()
    assert detail[0]["quantity"] == 10

    entries = _movements(api_client, keeper_token, inventory_id=stock["id"])
    # The API returns newest first; sort by id for the ledger sequence:
    # initial entrada (0), +5 entrada, -3 salida, +8 ajuste.
    deltas = [e["quantity"] for e in sorted(entries, key=lambda e: e["id"])]
    assert deltas == [0, 5, -3, 8]
    # The ledger reconstructs the current stock (acceptance criteria).
    assert sum(deltas) == detail[0]["quantity"]


def test_salida_insufficient_stock(
    api_client: TestClient, keeper_token: str
) -> None:
    medicine = _create_medicine(api_client, keeper_token, code="MED-M2")
    stock = _create_stock(api_client, keeper_token, medicine["id"], quantity=2)
    response = _movement(api_client, keeper_token, stock["id"], "salida", 5)
    assert response.status_code == 409
    assert "Insufficient stock" in response.json()["detail"]


def test_zero_quantity_for_entry_or_exit_is_rejected(
    api_client: TestClient, keeper_token: str
) -> None:
    medicine = _create_medicine(api_client, keeper_token, code="MED-M3")
    stock = _create_stock(api_client, keeper_token, medicine["id"], quantity=5)
    response = _movement(api_client, keeper_token, stock["id"], "entrada", 0)
    assert response.status_code == 422
    response = _movement(api_client, keeper_token, stock["id"], "salida", 0)
    assert response.status_code == 422


def test_movement_filters(api_client: TestClient, keeper_token: str) -> None:
    first = _create_medicine(api_client, keeper_token, code="MED-M4")
    second = _create_medicine(api_client, keeper_token, code="MED-M5")
    stock_one = _create_stock(api_client, keeper_token, first["id"], quantity=10)
    stock_two = _create_stock(api_client, keeper_token, second["id"], quantity=10)
    _movement(api_client, keeper_token, stock_one["id"], "salida", 4)
    _movement(api_client, keeper_token, stock_two["id"], "entrada", 6)

    by_type = _movements(api_client, keeper_token, movement_type="salida")
    assert len(by_type) == 1
    assert by_type[0]["inventory_id"] == stock_one["id"]

    by_medicine = _movements(api_client, keeper_token, medicine_id=second["id"])
    # initial stock entrada (10) + explicit entrada (6)
    assert len(by_medicine) == 2
    assert {e["quantity"] for e in by_medicine} == {10, 6}
    assert {e["inventory_id"] for e in by_medicine} == {stock_two["id"]}

    by_inventory = _movements(
        api_client, keeper_token, inventory_id=stock_one["id"]
    )
    assert {e["type"] for e in by_inventory} == {"entrada", "salida"}


def test_movement_unknown_inventory(api_client: TestClient, keeper_token: str) -> None:
    response = _movement(api_client, keeper_token, 9999, "entrada", 1)
    assert response.status_code == 404


# ----------------------------------------------------------------- alerts


def test_alerts_low_and_out_of_stock(
    api_client: TestClient, keeper_token: str
) -> None:
    low = _create_medicine(api_client, keeper_token, code="MED-L1")
    out = _create_medicine(api_client, keeper_token, code="MED-L2")
    healthy = _create_medicine(api_client, keeper_token, code="MED-L3")
    _create_stock(api_client, keeper_token, low["id"], quantity=3, min_stock=5)
    _create_stock(api_client, keeper_token, out["id"], quantity=0, min_stock=5)
    _create_stock(api_client, keeper_token, healthy["id"], quantity=50, min_stock=5)

    alerts = api_client.get(
        "/api/v1/inventory/alerts", headers=auth_headers(keeper_token)
    )
    assert alerts.status_code == 200
    body = alerts.json()
    assert [a["medicine_code"] for a in body] == ["MED-L2", "MED-L1"]
    assert body[0]["status"] == "out_of_stock"
    assert body[1]["status"] == "low"
    assert all(a["location_name"] == ORIGIN for a in body)