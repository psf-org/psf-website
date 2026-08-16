BEGIN;

INSERT INTO privileges (privilege_name, privilege_description, category, is_system_privilege)
SELECT 'trade_mission_manage', 'Create, edit, and manage trade missions and registrations', 'content', false
WHERE NOT EXISTS (SELECT 1 FROM privileges WHERE privilege_name = 'trade_mission_manage');

-- Grant to super_admin (R01) and senior_manager (R08)
INSERT INTO role_privileges (role_code, privilege_id)
SELECT r.code, p.privilege_id
FROM (VALUES ('R01'), ('R08')) AS r(code)
CROSS JOIN privileges p
WHERE p.privilege_name = 'trade_mission_manage'
  AND NOT EXISTS (
      SELECT 1 FROM role_privileges rp
      WHERE rp.role_code = r.code AND rp.privilege_id = p.privilege_id
  );

COMMIT;
