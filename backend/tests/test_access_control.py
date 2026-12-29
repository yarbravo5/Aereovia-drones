"""Access control tests: JWT-protected routers and admin-only routes (Phase 2).

Covers the acceptance criteria of the protection task:

- protected endpoints reject unauthenticated requests with 401
- authenticated non-admin roles get 403 on admin routes
- admin can manage users (list / create / activate)
"""

from fastapi.testclient import TestClient

from app.modules.auth.permissions import (
    ADMIN_ROLE,
    REQUESTER_ROLE,
    USERS_READ,
    role_has_permission,
)
from conftest import (
    ADMIN_EMAIL,
    INACTIVE_EMAIL,
    INACTIVE_PASSWORD,
    auth_headers,
    login_token,
)


def test_operational_stub_rejects_missing_token_with_401(
    api_client: TestClient,
) -> None:
    response = api_client.get("/api/v1/inventory/medicines")
    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials."


def test_operational_stub_still_501_for_authenticated_call(
    api_client: TestClient, admin_token: str
) -> None:
    response = api_client.get("/api/v1/requests/", headers=auth_headers(admin_token))
    assert response.status_code == 501
    assert "not implemented" in response.json()["detail"]


def test_users_routes_reject_missing_token_with_401(api_client: TestClient) -> None:
    list_response = api_client.get("/api/v1/users")
    create_response = api_client.post("/api/v1/users", json={})
    patch_response = api_client.patch(
        "/api/v1/users/1/activation", json={"is_active": True}
    )
    assert list_response.status_code == 401
    assert create_response.status_code == 401
    assert patch_response.status_code == 401


def test_users_routes_return_403_for_non_admin(
    api_client: TestClient, regular_token: str
) -> None:
    headers = auth_headers(regular_token)
    list_response = api_client.get("/api/v1/users", headers=headers)
    create_response = api_client.post(
        "/api/v1/users",
        json={
            "email": "new.user@test.aereovia.local",
            "password": "new-user-password",
            "full_name": "New User",
            "role": "requester",
        },
        headers=headers,
    )
    patch_response = api_client.patch(
        "/api/v1/users/1/activation", json={"is_active": True}, headers=headers
    )
    assert list_response.status_code == 403
    assert create_response.status_code == 403
    assert patch_response.status_code == 403
    assert "Insufficient permissions" in list_response.json()["detail"]


def test_admin_lists_users_without_password_fields(
    api_client: TestClient, admin_token: str
) -> None:
    response = api_client.get("/api/v1/users", headers=auth_headers(admin_token))
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body, list) and len(body) == 4
    emails = {user["email"] for user in body}
    assert ADMIN_EMAIL in emails
    for user in body:
        assert "hashed_password" not in user
        assert "password" not in user


def test_admin_creates_user_and_it_can_login(
    api_client: TestClient, admin_token: str
) -> None:
    admin_headers = auth_headers(admin_token)
    new_email = "planner.user@test.aereovia.local"
    response = api_client.post(
        "/api/v1/users",
        json={
            "email": new_email,
            "password": "planner-password",
            "full_name": "New Planner",
            "role": "planner",
        },
        headers=admin_headers,
    )
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == new_email
    assert body["role"] == "planner"
    assert body["is_active"] is True

    me_response = api_client.get(
        "/api/v1/auth/me",
        headers=auth_headers(login_token(api_client, new_email, "planner-password")),
    )
    assert me_response.status_code == 200
    assert me_response.json()["role"] == "planner"


def test_admin_create_duplicate_email_returns_409(
    api_client: TestClient, admin_token: str
) -> None:
    response = api_client.post(
        "/api/v1/users",
        json={
            "email": ADMIN_EMAIL,
            "password": "another-password",
            "full_name": "Duplicated",
            "role": "requester",
        },
        headers=auth_headers(admin_token),
    )
    assert response.status_code == 409


def test_admin_create_unknown_role_returns_404(
    api_client: TestClient, admin_token: str
) -> None:
    response = api_client.post(
        "/api/v1/users",
        json={
            "email": "ghost-role@test.aereovia.local",
            "password": "some-password",
            "full_name": "Ghost Role",
            "role": "nonexistent-role",
        },
        headers=auth_headers(admin_token),
    )
    assert response.status_code == 404


def test_admin_activates_inactive_user_and_it_can_login(
    api_client: TestClient,
    admin_token: str,
) -> None:
    admin_headers = auth_headers(admin_token)
    list_response = api_client.get("/api/v1/users", headers=admin_headers)
    inactive = next(
        user for user in list_response.json() if user["email"] == INACTIVE_EMAIL
    )

    response = api_client.patch(
        f"/api/v1/users/{inactive['id']}/activation",
        json={"is_active": True},
        headers=admin_headers,
    )
    assert response.status_code == 200
    assert response.json()["is_active"] is True

    login_response = api_client.post(
        "/api/v1/auth/login",
        json={"email": INACTIVE_EMAIL, "password": INACTIVE_PASSWORD},
    )
    assert login_response.status_code == 200


def test_admin_activation_of_unknown_user_returns_404(
    api_client: TestClient,
    admin_token: str,
) -> None:
    response = api_client.patch(
        "/api/v1/users/9999/activation",
        json={"is_active": True},
        headers=auth_headers(admin_token),
    )
    assert response.status_code == 404


def test_admin_cannot_deactivate_own_account(
    api_client: TestClient, admin_token: str
) -> None:
    me = api_client.get("/api/v1/auth/me", headers=auth_headers(admin_token))
    admin_id = me.json()["id"]
    response = api_client.patch(
        f"/api/v1/users/{admin_id}/activation",
        json={"is_active": False},
        headers=auth_headers(admin_token),
    )
    assert response.status_code == 400
    # The admin account (and its token) stays fully operational.
    me_after = api_client.get("/api/v1/auth/me", headers=auth_headers(admin_token))
    assert me_after.status_code == 200

def test_permission_matrix() -> None:
    # admin holds every action via the reserved wildcard.
    assert role_has_permission(ADMIN_ROLE, USERS_READ)
    assert role_has_permission(ADMIN_ROLE, "anything:else")
    # operational roles start empty until their phases land.
    assert not role_has_permission(REQUESTER_ROLE, USERS_READ)
    # unknown roles are denied by default.
    assert not role_has_permission("ghost-role", USERS_READ)