BEGIN;
INSERT INTO privileges (privilege_name, privilege_description, category)
VALUES ('analytics_view', 'View site analytics dashboard', 'analytics')
ON CONFLICT (privilege_name) DO NOTHING;
INSERT INTO role_privileges (role_code, privilege_id)
SELECT r.role_code, p.privilege_id FROM privileges p CROSS JOIN (VALUES ('R01'), ('R10')) AS r(role_code)
WHERE p.privilege_name = 'analytics_view' AND EXISTS (SELECT 1 FROM roles WHERE role_code = r.role_code)
ON CONFLICT DO NOTHING;
COMMIT;
