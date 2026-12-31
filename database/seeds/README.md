# Database seeds

Demo data for the Aereovia platform (Phases 2-4). Runs AFTER the Alembic
migrations and is safe to execute any number of times.

## How to run (from the repository root)

```powershell
backend\.venv\Scripts\python database\seeds\seed.py
```

The connection uses `DATABASE_URL` from `backend/.env` (same as the app
and the migrations). If the tables do not exist yet, the script fails
with a hint to run `alembic upgrade head` first.

## What it creates

- The five roles of the permission matrix
  (`backend/app/modules/auth/permissions.py`): admin, planner,
  warehouse_keeper, auditor, requester.
- The initial admin user (see below).
- One demo user per operational role:

| Email | Password | Role |
|---|---|---|
| `planner@aereovia.local` | `planner-demo-2026` | planner |
| `warehouse@aereovia.local` | `almacenista-demo-2026` | warehouse_keeper |
| `auditor@aereovia.local` | `auditor-demo-2026` | auditor |
| `requester@aereovia.local` | `solicitante-demo-2026` | requester |
- Demo inventory (Phase 3): two locations (Bodega Hospital El Tunal as
  origen, Hospital de Nazareth as destino), six medicines
  (MED-001..MED-006, including one cold-storage item) and their stock
  levels at the Tunal warehouse. MED-004 is deliberately below its
  threshold and MED-006 is out of stock, so
  GET /api/v1/inventory/alerts returns demo data.

- Demo history (Phase 4): seven historical supply requests
  (SOL-2026-101..107) in the five resting workflow states - three
  received, one in transit, one approved, one pending and one cancelled
  - with their complete audited status chains and the inventory
  movements coherent with them: dispatched requests left the Tunal
  warehouse (the hospital-side inventory is Phase 8 territory), so the
  dashboard metrics start populated and every stock level is
  reconstructible from the movement ledger.

DEMO credentials for local development only - never use them outside
the simulated environment.

## Initial admin (private password)

The admin password is NEVER stored in this repository:

- Set `SEED_ADMIN_PASSWORD` (and optionally `SEED_ADMIN_EMAIL`) in
  `backend/.env`: the seed keeps the admin account in sync with that
  value on every run.
- If left empty and the admin does not exist yet, the seed generates a
  strong random password and prints it ONCE (store it in the team vault
  or `backend/.env` right away - it is not saved anywhere).

Share real secrets through the team's private channel (vault / password
manager), never through the repository.

## Idempotency

- Roles and users are looked up by natural key (role name, email):
  running the seed twice never duplicates data.
- Re-running refreshes the password of seeded users to their canonical
  value (reproducible demo state); name, role and is_active of existing
  users are never modified (the admin API stays the source of truth).
- The admin password is only refreshed when SEED_ADMIN_PASSWORD is set,
  so a one-time random value never overwrites a working account.
- The demo history (requests + movements) is created only when no
  request exists yet: user-created requests are never touched and a
  second run is a no-op.
- Databases seeded before the demo history (Phase 3-only seed) keep
  their stock levels: a `seed: historic top-up` entrada restores the
  amount consumed by the historical dispatches, so the ledger stays
  coherent. The legacy path backdates the dispatches before the
  original seed time (a documented narrative limitation; fresh
  databases get a perfectly ordered ledger).

Operational seeds (demo medicines, aircraft, ...) will be added per
roadmap phase following this same pattern.