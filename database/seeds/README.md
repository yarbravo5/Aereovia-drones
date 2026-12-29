# Database seeds

This folder will hold seed scripts for demonstration and test data.

**Status:** no seeds yet. Demo roles/users seeds are the next Phase 2 step. The frontend prototype uses
local mock data (`frontend/src/mocks/`) and does not connect to any database.

Planned strategy (Phase 2+):

- `demo.sql` or Python seed scripts executed after migrations in development
  environments (users, roles, demo medicines, demo aircraft).
- Seeds must be idempotent and explicitly marked as DEMO data.
- Never include real personal data or real credentials in seed files.