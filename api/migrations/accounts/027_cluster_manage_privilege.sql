-- ============================================================
-- 027_cluster_manage_privilege.sql  (idempotent)
-- Adds cluster_manage privilege; grants to R01 super_admin and
-- R30 communications_officer by default.
-- ============================================================

BEGIN;

INSERT INTO privileges (privilege_name, privilege_description, category, is_system_privilege, created_at)
VALUES (
    'cluster_manage',
    'Manage the 5 PSF clusters, their leadership timelines, and member associations.',
    'content', TRUE, NOW()
)
ON CONFLICT (privilege_name) DO UPDATE
   SET privilege_description = EXCLUDED.privilege_description,
       category = EXCLUDED.category;

-- Grant to R01 super_admin
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R01', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name = 'cluster_manage'
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R01' AND rp.privilege_id = p.privilege_id
   );

-- Grant to R30 communications_officer
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R30', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name = 'cluster_manage'
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R30' AND rp.privilege_id = p.privilege_id
   );

COMMIT;
