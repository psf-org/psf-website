-- ============================================================
-- 021_admin_privileges_seed.sql
--   Add three new privileges mapped to your actual schema
-- ============================================================

BEGIN;

-- 1. Insert the new privileges using your actual column names
INSERT INTO privileges (privilege_name, privilege_description, category) VALUES
    ('role_manage', 'View, create, edit, delete roles. Assign privileges to roles.', 'administration'),
    ('inbox_manage', 'View and respond to public contact / suggestion / complaint submissions.', 'administration'),
    ('sms_send',     'Compose and dispatch bulk SMS campaigns. View campaign history.', 'communications')
ON CONFLICT (privilege_name) DO UPDATE SET
    privilege_description = EXCLUDED.privilege_description,
    category = EXCLUDED.category;

-- 2. Associate them to roles in the junction table using privilege_id lookups
-- Super Admin (R01) gets all three
INSERT INTO role_privileges (role_code, privilege_id) VALUES
    ('R01', (SELECT privilege_id FROM privileges WHERE privilege_name = 'role_manage')),
    ('R01', (SELECT privilege_id FROM privileges WHERE privilege_name = 'inbox_manage')),
    ('R01', (SELECT privilege_id FROM privileges WHERE privilege_name = 'sms_send'))
ON CONFLICT (role_code, privilege_id) DO NOTHING;

-- Admin Limited (R02) gets inbox_manage
INSERT INTO role_privileges (role_code, privilege_id) VALUES
    ('R02', (SELECT privilege_id FROM privileges WHERE privilege_name = 'inbox_manage'))
ON CONFLICT (role_code, privilege_id) DO NOTHING;

COMMIT;
