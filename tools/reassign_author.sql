-- Move published content from one author to another (psf_apex), e.g. from the developer account to the
-- Head of Communications. Dry run by default; save with -v apply=1. Find the two user_ids in psf_accounts first:
--   psql -h 127.0.0.1 -U accounts_app -d psf_accounts -Atc "SELECT user_id, full_name FROM accounts WHERE username IN ('gad','william.buningwire')"
--   psql -h 127.0.0.1 -U apex_app -d psf_apex -v from_id=1 -v to_id=47 -v "to_name=William BUNINGWIRE" -f tools/reassign_author.sql
--   (same command with -v apply=1 to save)
\set ON_ERROR_STOP on
\if :{?apply}
\else
  \set apply 0
\endif
\if :{?from_id}
\else
  \echo 'Give -v from_id=<user_id> -v to_id=<user_id> -v "to_name=<Full Name>"'
  \quit
\endif
BEGIN;
UPDATE articles   SET author_user_id = :to_id, author_name_cached = :'to_name' WHERE author_user_id = :from_id;
UPDATE events     SET author_user_id = :to_id, author_name_cached = :'to_name' WHERE author_user_id = :from_id;
UPDATE galleries  SET author_user_id = :to_id, author_name_cached = :'to_name' WHERE author_user_id = :from_id;
UPDATE newsletters SET author_user_id = :to_id, author_name_cached = :'to_name' WHERE author_user_id = :from_id;
\echo '=== Articles by author now ==='
SELECT author_name_cached, count(*) FROM articles GROUP BY 1 ORDER BY 2 DESC;
\if :apply
  COMMIT;
  \echo 'Saved.'
\else
  ROLLBACK;
  \echo 'Dry run only: nothing was saved. Run again with -v apply=1 to save.'
\endif
