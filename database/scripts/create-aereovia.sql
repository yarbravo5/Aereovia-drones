-- Aereovia local development database bootstrap (idempotent).
-- Run once against the local PostgreSQL instance (adjust port as needed):
--   psql -U postgres -p 5433 -f database\scripts\create-aereovia.sql
-- Matches backend/.env placeholder credentials (local development only).

-- Role: aereovia / aereovia (created if missing).
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'aereovia') THEN
    CREATE ROLE aereovia LOGIN PASSWORD 'aereovia';
  END IF;
END
$$;

-- Always ensure the known dev password (in case the role pre-existed
-- with a different one).
ALTER ROLE aereovia LOGIN PASSWORD 'aereovia';

-- Database: aereovia (created only if missing; \gexec runs the generated statement)
SELECT 'CREATE DATABASE aereovia OWNER aereovia'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'aereovia')\gexec

-- Ensure privileges (harmless if already owner).
GRANT ALL PRIVILEGES ON DATABASE aereovia TO aereovia;
