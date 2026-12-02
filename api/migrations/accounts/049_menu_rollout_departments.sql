-- 049_menu_rollout_departments.sql (psf_accounts)
-- GUIDE-024: Menu rollout made simple: a page is shown to everyone, hidden, or shown only to chosen departments.
--   is_open = true                    → everyone with the privilege
--   is_open = false, departments = {} → hidden (super admins only)
--   is_open = false, departments set  → only staff of those departments (plus super admins)
BEGIN;
ALTER TABLE menu_rollout ADD COLUMN IF NOT EXISTS departments text[] NOT NULL DEFAULT '{}';
COMMIT;
