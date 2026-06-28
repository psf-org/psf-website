-- ============================================================
-- 024_roles_timestamp_trigger.sql  (idempotent)
--
-- Auto-stamp created_at and updated_at on INSERT/UPDATE so that any
-- code path (Python service, raw SQL, future migrations) is safe
-- against the NOT NULL constraint on these timestamp columns.
--
-- The function is generic and can be reused by any table that has
-- created_at + updated_at columns.
-- ============================================================

BEGIN;

-- 1) Generic trigger function. Sets updated_at always; created_at only
--    on INSERT and only if it wasn't explicitly provided.
CREATE OR REPLACE FUNCTION trigger_stamp_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    -- INSERT: set created_at if missing, always set updated_at
    IF (TG_OP = 'INSERT') THEN
        IF NEW.created_at IS NULL THEN
            NEW.created_at = NOW();
        END IF;
        NEW.updated_at = NOW();
    -- UPDATE: bump updated_at on every row change
    ELSIF (TG_OP = 'UPDATE') THEN
        NEW.updated_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2) Attach to the roles table (drop any prior version first for idempotency)
DROP TRIGGER IF EXISTS trg_roles_stamp_timestamps ON roles;
CREATE TRIGGER trg_roles_stamp_timestamps
    BEFORE INSERT OR UPDATE ON roles
    FOR EACH ROW
    EXECUTE FUNCTION trigger_stamp_timestamps();

-- 3) Attach to accounts, privileges, role_privileges as well (defensive —
--    these tables also have created_at/updated_at and could hit the same
--    bug from any future write path)
DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY['accounts', 'privileges', 'sessions', 'audit_logs'];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        -- Only attach if the table exists AND has both timestamp columns
        IF EXISTS (
            SELECT 1 FROM information_schema.tables
             WHERE table_schema = 'public' AND table_name = t
        ) AND EXISTS (
            SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = t AND column_name = 'updated_at'
        ) THEN
            EXECUTE format(
                'DROP TRIGGER IF EXISTS trg_%I_stamp_timestamps ON %I',
                t, t
            );
            EXECUTE format(
                'CREATE TRIGGER trg_%I_stamp_timestamps
                     BEFORE INSERT OR UPDATE ON %I
                     FOR EACH ROW EXECUTE FUNCTION trigger_stamp_timestamps()',
                t, t
            );
        END IF;
    END LOOP;
END $$;

COMMIT;
