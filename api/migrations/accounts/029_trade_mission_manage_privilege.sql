BEGIN;
INSERT INTO privileges (privilege_name, privilege_description, privilege_category, is_active, created_at, updated_at)
VALUES ('trade_mission_manage', 'Manage trade missions and registrations', 'content', true, NOW(), NOW())
ON CONFLICT (privilege_name) DO NOTHING;

INSERT INTO role_privileges (role_code, privilege_id, created_at)
SELECT 'R01', privilege_id, NOW() FROM privileges WHERE privilege_name = 'trade_mission_manage' ON CONFLICT DO NOTHING;
INSERT INTO role_privileges (role_code, privilege_id, created_at)
SELECT 'R30', privilege_id, NOW() FROM privileges WHERE privilege_name = 'trade_mission_manage' ON CONFLICT DO NOTHING;
COMMIT;
