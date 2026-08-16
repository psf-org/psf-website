-- ============================================================
-- 025_roles_scalability_columns.sql  (idempotent)
--
-- Adds optional columns to `roles` for scalability:
--   - is_active     : soft-delete flag (keeps audit history when role retired)
--   - parent_role_code : nullable self-FK for role inheritance later
--   - metadata      : JSONB for future extension without schema changes
--
-- All columns are NULLABLE or have defaults so existing rows aren't broken.
-- ============================================================

BEGIN;

ALTER TABLE roles
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE roles
    ADD COLUMN IF NOT EXISTS parent_role_code VARCHAR(5)
        REFERENCES roles(role_code) ON DELETE SET NULL;

ALTER TABLE roles
    ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Useful indexes for the matrix UI / role lookups
CREATE INDEX IF NOT EXISTS idx_roles_hierarchy
    ON roles (hierarchy_level, role_code);

CREATE INDEX IF NOT EXISTS idx_roles_is_active
    ON roles (is_active)
    WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_roles_parent
    ON roles (parent_role_code)
    WHERE parent_role_code IS NOT NULL;

-- Speeds up the matrix join (role_privileges → privileges)
CREATE INDEX IF NOT EXISTS idx_role_privileges_role_code
    ON role_privileges (role_code);

COMMIT;
