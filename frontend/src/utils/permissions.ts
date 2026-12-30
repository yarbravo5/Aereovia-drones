import type { AuthUser } from "../types/api";

/**
 * Frontend mirror of the backend permission matrix
 * (backend/app/modules/auth/permissions.py).
 *
 * The API is the real enforcement: these helpers only decide which
 * mutation controls to render, so read-only roles never see buttons
 * that would answer 403.
 */

/** Roles granted inventory:write (admin holds "*", the wildcard). */
const INVENTORY_WRITE_ROLES: ReadonlySet<string> = new Set([
  "admin",
  "warehouse_keeper",
]);

/** True when the user may create/edit medicines and register movements. */
export function canInventoryWrite(user: AuthUser | null): boolean {
  return user !== null && INVENTORY_WRITE_ROLES.has(user.role);
}