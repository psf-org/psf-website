-- 043: remove indexes that duplicate a unique constraint or another index (faster writes, same reads),
-- retire the empty "None" department. Safe to re-run. Run as accounts_app.
BEGIN;
DROP INDEX IF EXISTS idx_accounts_email;              -- same as accounts_email_key (unique)
DROP INDEX IF EXISTS idx_accounts_username;           -- same as accounts_username_key (unique)
DROP INDEX IF EXISTS idx_accounts_info_nid;           -- same as accounts_info_nid_number_key (unique)
DROP INDEX IF EXISTS idx_role_privileges_role_code;   -- covered by role_privileges_role_code_privilege_id_key
DROP INDEX IF EXISTS idx_role_privileges_role;        -- covered by role_privileges_role_code_privilege_id_key
DROP INDEX IF EXISTS idx_photos_user_active;          -- same as idx_one_active_photo_per_user (unique)

UPDATE departments d SET is_active = false
WHERE d.department_name = 'None' AND d.is_active
  AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.department_code = d.department_code)
  AND NOT EXISTS (SELECT 1 FROM positions p WHERE p.default_department_code = d.department_code)
  AND NOT EXISTS (SELECT 1 FROM employment_timeline t WHERE t.department_code = d.department_code);
COMMIT;

ANALYZE accounts;
ANALYZE accounts_info;
ANALYZE role_privileges;
ANALYZE employment_timeline;
