-- Leadership history as of November 2026 (psf_accounts). Dry run by default; save with -v apply=1.
--   psql -h 127.0.0.1 -U accounts_app -d psf_accounts -f tools/history_2026_11.sql
--   psql -h 127.0.0.1 -U accounts_app -d psf_accounts -v apply=1 -f tools/history_2026_11.sql
-- What it records (dates without a day use the 1st, as agreed):
--   * Chief Advocacy Officer (PS02) and Chief Operating Officer (PS03) are no longer used: kept for history, marked Inactive.
--     The Deputy CEO (PS39) replaces both.
--   * Callixte KANAMUGIRE: Chief Advocacy Officer until 30 Apr 2026, Acting CEO 1 May – 31 Oct 2026; account kept, inactive.
--   * Joseph MUTABAZI: Director of Advocacy, resigned; account kept, inactive. His end date = the day Albert MUGISHA's
--     Director of Advocacy record starts (who took over); correct it in Dashboard → Staff → profile → History if HR has the exact day.
-- People are found by username; anyone missing is skipped. Safe to run twice.
\set ON_ERROR_STOP on
\if :{?apply}
\else
  \set apply 0
\endif
BEGIN;

UPDATE positions SET position_status = 'Inactive',
       metadata = metadata || jsonb_build_object('retired_note', 'Replaced by the Deputy CEO (PS39) from November 2026')
 WHERE position_code IN ('PS02', 'PS03');

-- Callixte KANAMUGIRE
WITH a AS (SELECT user_id, department_code, role_code, join_date FROM accounts WHERE username = 'callixte.kanamugire')
DELETE FROM employment_timeline t USING a
 WHERE t.user_id = a.user_id AND t.position_code IN ('PS01', 'PS02')
   AND NOT (t.notes IS NOT NULL AND t.notes LIKE 'history 2026-11:%');
WITH a AS (SELECT user_id, coalesce(department_code, 'DP01') AS dept, role_code, join_date FROM accounts WHERE username = 'callixte.kanamugire')
INSERT INTO employment_timeline (user_id, position_code, department_code, role_code, started_at, ended_at, change_reason, is_visible_on_profile, notes)
SELECT a.user_id, 'PS02', a.dept, a.role_code, least(coalesce(a.join_date, DATE '2026-04-30'), DATE '2026-04-30'), DATE '2026-04-30', 'hired', true,
       'history 2026-11: Chief Advocacy Officer'
  FROM a WHERE NOT EXISTS (SELECT 1 FROM employment_timeline t WHERE t.user_id = a.user_id AND t.notes = 'history 2026-11: Chief Advocacy Officer')
UNION ALL
SELECT a.user_id, 'PS01', 'DP01', a.role_code, DATE '2026-05-01', DATE '2026-10-31', 'promotion', true,
       'history 2026-11: Acting Chief Executive Officer'
  FROM a WHERE NOT EXISTS (SELECT 1 FROM employment_timeline t WHERE t.user_id = a.user_id AND t.notes = 'history 2026-11: Acting Chief Executive Officer');
UPDATE accounts SET status = 'inactive', is_public_visible = false, position_code = 'PS01', department_code = 'DP01',
       deactivated_at = coalesce(deactivated_at, TIMESTAMPTZ '2026-10-31 23:59:00+02'),
       deactivation_reason = 'Acting CEO term ended 31 Oct 2026; kept for history',
       metadata = metadata || jsonb_build_object('title_override', 'Acting Chief Executive Officer (May – Oct 2026)')
 WHERE username = 'callixte.kanamugire';

-- Joseph MUTABAZI
WITH j AS (SELECT user_id FROM accounts WHERE username = 'joseph.mutabazi'),
     took AS (SELECT min(t.started_at) AS d FROM employment_timeline t JOIN accounts a ON a.user_id = t.user_id
              WHERE a.username = 'albert.mugisha' AND t.position_code = 'PS15')
UPDATE employment_timeline t SET ended_at = greatest(t.started_at, coalesce((SELECT d FROM took), DATE '2026-10-31')),
       change_reason = 'resignation'
  FROM j WHERE t.user_id = j.user_id AND t.ended_at IS NULL;
UPDATE accounts SET status = 'inactive', is_public_visible = false,
       deactivated_at = coalesce(deactivated_at, now()), deactivation_reason = 'Resigned (Director of Advocacy); kept for history'
 WHERE username = 'joseph.mutabazi';

\echo '=== Result ==='
SELECT a.username, a.status, a.is_public_visible AS public, t.position_code, t.started_at, t.ended_at, t.change_reason, t.notes
  FROM accounts a LEFT JOIN employment_timeline t ON t.user_id = a.user_id
 WHERE a.username IN ('callixte.kanamugire', 'joseph.mutabazi') ORDER BY a.username, t.started_at;
SELECT position_code, position_name, position_status FROM positions WHERE position_code IN ('PS02', 'PS03', 'PS39') ORDER BY 1;

\if :apply
  COMMIT;
  \echo 'Saved.'
\else
  ROLLBACK;
  \echo 'Dry run only: nothing was saved. Run again with -v apply=1 to save.'
\endif
