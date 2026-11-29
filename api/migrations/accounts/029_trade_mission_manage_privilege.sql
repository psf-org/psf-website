BEGIN;
INSERT INTO privileges (privilege_name, privilege_description, category)
VALUES ('trade_mission_manage', 'Manage trade missions and registrations', 'content')
ON CONFLICT (privilege_name) DO NOTHING;
INSERT INTO role_privileges (role_code, privilege_id)
SELECT r.role_code, p.privilege_id FROM privileges p CROSS JOIN (VALUES ('R01'), ('R30')) AS r(role_code)
WHERE p.privilege_name = 'trade_mission_manage' AND EXISTS (SELECT 1 FROM roles WHERE role_code = r.role_code)
ON CONFLICT DO NOTHING;
COMMIT;
