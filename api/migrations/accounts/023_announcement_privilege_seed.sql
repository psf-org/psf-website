-- ============================================================
-- 023_announcement_privilege_seed.sql  (psf_accounts) — idempotent
-- ============================================================
BEGIN;

INSERT INTO privileges (privilege_name, privilege_description, category, is_system_privilege, created_at)
VALUES (
    'announcement_manage',
    'Create, edit, publish, and archive top-bar site announcements (Kwibuka, membership, expo, custom).',
    'content', TRUE, NOW()
)
ON CONFLICT (privilege_name) DO UPDATE
   SET privilege_description = EXCLUDED.privilege_description,
       category               = EXCLUDED.category;

-- Grant to R01 super_admin (can manage all including 'custom' / requires_super_admin=TRUE)
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R01', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name = 'announcement_manage'
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R01' AND rp.privilege_id = p.privilege_id
   );

-- Grant to R03 editor as well (can manage non-super-admin-only announcements)
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R03', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name = 'announcement_manage'
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R03' AND rp.privilege_id = p.privilege_id
   );

COMMIT;
