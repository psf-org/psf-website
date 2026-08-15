BEGIN;

-- 1. Insert the two privileges (skip if already there).
INSERT INTO privileges (privilege_name, privilege_description)
SELECT v.name, v.descr
FROM (VALUES
    ('appointment_manage', 'Approve, schedule, and manage Business Connect meetings and profiles'),
    ('appointment_view',   'View Business Connect profiles, requests, meetings, and reports')
) AS v(name, descr)
WHERE NOT EXISTS (SELECT 1 FROM privileges p WHERE p.privilege_name = v.name);

-- 2. super_admin (R01) + senior_manager (R08): manage + view.
INSERT INTO role_privileges (role_code, privilege_id)
SELECT r.code, p.privilege_id
FROM (VALUES ('R01'), ('R08')) AS r(code)
CROSS JOIN privileges p
WHERE p.privilege_name IN ('appointment_manage', 'appointment_view')
  AND NOT EXISTS (
      SELECT 1 FROM role_privileges rp
      WHERE rp.role_code = r.code AND rp.privilege_id = p.privilege_id
  );

-- 3. admin_limited (R02): view only.
INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R02', p.privilege_id
FROM privileges p
WHERE p.privilege_name = 'appointment_view'
  AND NOT EXISTS (
      SELECT 1 FROM role_privileges rp
      WHERE rp.role_code = 'R02' AND rp.privilege_id = p.privilege_id
  );

COMMIT;
