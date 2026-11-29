-- 044_access_board_polish.sql (psf_accounts)
-- 1. Super admin (R01) holds every privilege, now and whenever a new privilege is added.
-- 2. Business Connect, trade missions and banners reach the teams that run them.
-- 3. Board titles read Chairperson, 1st Vice Chairperson, 2nd Vice Chairperson; unused duplicates retired.
BEGIN;

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R01', privilege_id FROM privileges
ON CONFLICT (role_code, privilege_id) DO NOTHING;

CREATE OR REPLACE FUNCTION grant_new_privilege_to_super_admin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO role_privileges (role_code, privilege_id) VALUES ('R01', NEW.privilege_id)
  ON CONFLICT (role_code, privilege_id) DO NOTHING;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_privileges_super_admin ON privileges;
CREATE TRIGGER trg_privileges_super_admin AFTER INSERT ON privileges
  FOR EACH ROW EXECUTE FUNCTION grant_new_privilege_to_super_admin();

INSERT INTO privileges (privilege_name, privilege_description, category) VALUES
  ('appointment_view', 'See Business Connect profiles, requests and meetings', 'business_connect'),
  ('appointment_manage', 'Approve Business Connect profiles, schedule meetings, manage venues', 'business_connect')
ON CONFLICT (privilege_name) DO NOTHING;

INSERT INTO role_privileges (role_code, privilege_id)
SELECT g.role_code, p.privilege_id
FROM (VALUES
  ('R02', 'appointment_view'), ('R02', 'appointment_manage'),
  ('R08', 'appointment_view'), ('R08', 'appointment_manage'),
  ('R31', 'appointment_view'), ('R31', 'appointment_manage'),
  ('R32', 'appointment_view'), ('R32', 'appointment_manage'),
  ('R10', 'appointment_view'),
  ('R08', 'trade_mission_manage'), ('R32', 'trade_mission_manage'),
  ('R03', 'banner_manage'), ('R30', 'banner_manage')
) AS g(role_code, privilege_name)
JOIN privileges p ON p.privilege_name = g.privilege_name
WHERE EXISTS (SELECT 1 FROM roles r WHERE r.role_code = g.role_code)
ON CONFLICT (role_code, privilege_id) DO NOTHING;

UPDATE positions SET position_name = '1st Vice Chairperson', position_acronym = 'VC1', hierarchy_level = 2, display_order = 1
 WHERE position_code = 'BD02';
UPDATE positions SET position_name = '2nd Vice Chairperson', position_acronym = 'VC2', hierarchy_level = 2, display_order = 2
 WHERE position_code = 'BD03';
UPDATE positions SET hierarchy_level = 1, display_order = 1 WHERE position_code = 'BD01';

UPDATE positions p SET position_status = 'Deprecated'
 WHERE p.position_code IN ('PS107', 'PS108', 'PS109')
   AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.position_code = p.position_code AND a.status = 'active');

COMMIT;
