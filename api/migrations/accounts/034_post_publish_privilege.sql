BEGIN;

-- Add the missing privilege. Columns match your real privileges table:
-- privilege_name, privilege_description, category, is_system_privilege, created_at
INSERT INTO privileges (privilege_name, privilege_description, category, is_system_privilege, created_at)
VALUES ('post_publish', 'Publish and unpublish content (articles, galleries, events)', 'content', false, NOW())
ON CONFLICT (privilege_name) DO NOTHING;

-- Grant to R01 super_admin, R02 admin_limited, R03 editor.
-- role_privileges columns: role_code, privilege_id, granted_at
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT r.role_code, p.privilege_id, NOW()
FROM (VALUES ('R01'), ('R02'), ('R03')) AS r(role_code)
CROSS JOIN privileges p
WHERE p.privilege_name = 'post_publish'
ON CONFLICT (role_code, privilege_id) DO NOTHING;

COMMIT;
