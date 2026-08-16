-- ============================================================
-- 021_admin_privileges_seed.sql  (idempotent)
-- Seeds three new privileges and grants them to R01 / R02.
-- Uses the REAL column names: privilege_name + privilege_description.
-- Safe to re-run.
-- ============================================================

BEGIN;

-- Ensure category column exists with a default (it should already)
ALTER TABLE privileges
    ADD COLUMN IF NOT EXISTS category VARCHAR(50) NOT NULL DEFAULT 'general';

-- Categorize existing privileges where they're still on the default
UPDATE privileges
   SET category = 'content'
 WHERE category = 'general'
   AND (privilege_name LIKE 'post_%' OR privilege_name = 'event_manage');

UPDATE privileges
   SET category = 'administration'
 WHERE category = 'general'
   AND privilege_name IN ('user_manage', 'audit_view');

-- UPSERT the three new privileges using privilege_name as the unique key
INSERT INTO privileges (privilege_name, privilege_description, category, is_system_privilege, created_at)
VALUES
    ('role_manage',
     'View, create, edit, delete roles. Assign privileges to roles.',
     'administration', TRUE, NOW()),
    ('inbox_manage',
     'View and respond to public contact / suggestion / complaint submissions.',
     'administration', TRUE, NOW()),
    ('sms_send',
     'Compose and dispatch bulk SMS campaigns. View campaign history.',
     'communications', TRUE, NOW())
ON CONFLICT (privilege_name) DO UPDATE
   SET privilege_description = EXCLUDED.privilege_description,
       category               = EXCLUDED.category,
       is_system_privilege    = EXCLUDED.is_system_privilege;

-- Grant role_manage + inbox_manage + sms_send to R01 super_admin
-- Skip if the (role_code, privilege_id) pair already exists.
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R01', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('role_manage', 'inbox_manage', 'sms_send')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R01' AND rp.privilege_id = p.privilege_id
   );

-- Grant inbox_manage to R02 admin_limited as well
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R02', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name = 'inbox_manage'
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R02' AND rp.privilege_id = p.privilege_id
   );

COMMIT;
