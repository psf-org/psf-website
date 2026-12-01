-- 045_hr_insights.sql (psf_accounts)
-- HR insights (staff statistics: gender, age, contracts, education …) become HR-only.
-- New privilege hr_insights: super admin (automatically, trigger from 044) and whoever holds a Human Resources
-- position. The CEO sees them only when HR shares them for a limited time (Dashboard → HR insights → Give CEO access),
-- which is a normal temporary privilege grant: dated, with a reason, in the access history and audit log.
-- Individual HR records keep their current rules (hr_access / user_manage).
BEGIN;

INSERT INTO privileges (privilege_name, privilege_description, category)
VALUES ('hr_insights', 'See HR insights (staff statistics). HR can share it with the CEO for a limited time', 'hr')
ON CONFLICT (privilege_name) DO NOTHING;

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R01', privilege_id FROM privileges WHERE privilege_name = 'hr_insights'
ON CONFLICT (role_code, privilege_id) DO NOTHING;

INSERT INTO user_privileges (user_id, privilege_id, effect, scope, reason)
SELECT a.user_id, p.privilege_id, 'grant', 'all', 'Holds a Human Resources position (migration 045)'
FROM accounts a
JOIN positions pos ON pos.position_code = a.position_code
CROSS JOIN privileges p
WHERE p.privilege_name = 'hr_insights'
  AND a.status = 'active'
  AND pos.position_name ILIKE '%human resource%'
  AND NOT EXISTS (SELECT 1 FROM user_privileges u WHERE u.user_id = a.user_id AND u.privilege_id = p.privilege_id
                  AND u.revoked_at IS NULL);

COMMIT;
