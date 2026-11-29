-- Remove the demo and test accounts created while the platform was built (psf_accounts).
-- Dry run by default (shows what would go, then rolls back). Save with -v apply=1.
--   psql -h 127.0.0.1 -U accounts_app -d psf_accounts -f tools/cleanup_demo.sql
--   psql -h 127.0.0.1 -U accounts_app -d psf_accounts -v apply=1 -f tools/cleanup_demo.sql
-- Only inactive accounts on the list below are touched. Their audit log lines stay (user shown as removed).
\set ON_ERROR_STOP on
\if :{?apply}
\else
  \set apply 0
\endif
BEGIN;
CREATE TEMP TABLE demo_accounts ON COMMIT DROP AS
SELECT user_id, username, full_name, email FROM accounts
WHERE status <> 'active'
  AND username IN ('test_admin', 'test_editor', 'test_staff', 'bruno.fernandez', 'cristiano.ronaldo',
                   'james.bryant', 'francois.muneza', 'annete.musabye', 'charles.nunez');

\echo '=== Demo accounts to remove ==='
SELECT * FROM demo_accounts ORDER BY user_id;

-- SMS campaigns keep their sender (RESTRICT): hand them to the first super admin instead of deleting history.
UPDATE sms_campaigns SET sender_user_id = (SELECT min(user_id) FROM accounts WHERE role_code = 'R01' AND status = 'active')
WHERE sender_user_id IN (SELECT user_id FROM demo_accounts);
UPDATE accounts SET deactivated_by_user_id = NULL WHERE deactivated_by_user_id IN (SELECT user_id FROM demo_accounts);
DELETE FROM accounts WHERE user_id IN (SELECT user_id FROM demo_accounts);

\echo '=== Accounts left ==='
SELECT status, count(*) FROM accounts GROUP BY status ORDER BY status;

\if :apply
  COMMIT;
  \echo 'Saved.'
\else
  ROLLBACK;
  \echo 'Dry run only: nothing was saved. Run again with -v apply=1 to save.'
\endif
