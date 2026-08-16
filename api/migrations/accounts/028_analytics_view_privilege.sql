BEGIN;

INSERT INTO privileges (privilege_name, privilege_description, privilege_category, is_active, created_at, updated_at)
VALUES ('analytics_view', 'View site analytics dashboard', 'analytics', true, NOW(), NOW())
ON CONFLICT (privilege_name) DO NOTHING;

-- Grant to super_admin (R01) and ceo_office (R10)
INSERT INTO role_privileges (role_code, privilege_id, created_at)
SELECT 'R01', privilege_id, NOW() FROM privileges WHERE privilege_name = 'analytics_view'
ON CONFLICT DO NOTHING;

INSERT INTO role_privileges (role_code, privilege_id, created_at)
SELECT 'R10', privilege_id, NOW() FROM privileges WHERE privilege_name = 'analytics_view'
ON CONFLICT DO NOTHING;

COMMIT;
