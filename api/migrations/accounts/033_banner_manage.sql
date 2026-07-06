BEGIN;

INSERT INTO privileges (privilege_name, privilege_description, privilege_category, is_active, created_at, updated_at)
VALUES ('banner_manage', 'Manage homepage banners and carousels', 'content', true, NOW(), NOW())
ON CONFLICT (privilege_name) DO NOTHING;

-- super_admin (R01) + communications (adjust R21 to your comms role code)
INSERT INTO role_privileges (role_code, privilege_id, created_at)
SELECT 'R01', privilege_id, NOW() FROM privileges WHERE privilege_name = 'banner_manage'
ON CONFLICT DO NOTHING;

INSERT INTO role_privileges (role_code, privilege_id, created_at)
SELECT 'R21', privilege_id, NOW() FROM privileges WHERE privilege_name = 'banner_manage'
ON CONFLICT DO NOTHING;

COMMIT;
