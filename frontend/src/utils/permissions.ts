import type { AuthUser } from "../types/api";
import type { RequestStatus } from "../types";

/**
 * Frontend mirrors of the backend permission matrix
 * (backend/app/modules/auth/permissions.py).
 *
 * The API is the real enforcement: these helpers only decide which
 * mutation controls to render, so roles without a permission never see
 * buttons that would answer 403 (or 409 for invalid transitions).
 */

// ---------------------------------------------------------------- inventory

/** Roles granted inventory:write (admin holds "*", the wildcard). */
const INVENTORY_WRITE_ROLES: ReadonlySet<string> = new Set([
  "admin",
  "warehouse_keeper",
]);

/** True when the user may create/edit medicines and register movements. */
export function canInventoryWrite(user: AuthUser | null): boolean {
  return user !== null && INVENTORY_WRITE_ROLES.has(user.role);
}

// ---------------------------------------------------------------- requests

/**
 * One matrix action per UI transition target; "pending" is only the
 * initial status at creation, so it has no transition action (mirrors
 * TRANSITION_PERMISSIONS in the requests router).
 */
const REQUEST_TRANSITION_ACTIONS: Partial<Record<RequestStatus, string>> = {
  approved: "requests:approve",
  planning: "requests:plan",
  in_transit: "requests:dispatch",
  received: "requests:receive",
  cancelled: "requests:cancel",
};

/** Role -> granted request actions (mirrors ROLE_PERMISSIONS). */
const REQUEST_ACTIONS_BY_ROLE: Record<string, ReadonlySet<string>> = {
  admin: new Set(["*"]),
  planner: new Set(["requests:read", "requests:approve", "requests:plan"]),
  warehouse_keeper: new Set([
    "requests:read",
    "requests:dispatch",
    "requests:receive",
  ]),
  auditor: new Set(["requests:read"]),
  requester: new Set([
    "requests:read",
    "requests:create",
    "requests:cancel",
  ]),
};

function roleHoldsRequestAction(role: string, action: string): boolean {
  const granted = REQUEST_ACTIONS_BY_ROLE[role];
  return granted !== undefined && (granted.has("*") || granted.has(action));
}

/** True when the user may register new supply requests. */
export function canCreateRequest(user: AuthUser | null): boolean {
  return user !== null && roleHoldsRequestAction(user.role, "requests:create");
}

/**
 * True when the user may move a request to `to`.
 *
 * Mirrors the backend router: the role must hold the transition action
 * and cancellation additionally requires ownership (the requester can
 * only cancel its own requests) unless the role holds the wildcard.
 */
export function canTransitionRequest(
  user: AuthUser | null,
  to: RequestStatus,
  requestOwnerEmail: string,
): boolean {
  if (user === null) return false;
  const action = REQUEST_TRANSITION_ACTIONS[to];
  if (action === undefined || !roleHoldsRequestAction(user.role, action)) {
    return false;
  }
  if (action === "requests:cancel" && user.email !== requestOwnerEmail) {
    return roleHoldsRequestAction(user.role, "*");
  }
  return true;
}