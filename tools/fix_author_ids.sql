-- Make every article/event/gallery/newsletter that SHOWS an author's name also point at that author's account
-- (psf_apex). Needed after GUIDE-020: content was moved to "William BUNINGWIRE" with the server's id (47) while his
-- id on the laptop is 150, and events from tools/events_2026.sql were saved with author_id=47.
-- Dry run by default; save with -v apply=1.
--   psql -h 127.0.0.1 -U accounts_app -d psf_accounts -Atc "SELECT user_id, full_name FROM accounts WHERE username='william.buningwire'"
--   psql -h 127.0.0.1 -U apex_app -d psf_apex -v to_id=150 -v "to_name=William BUNINGWIRE" -f tools/fix_author_ids.sql
--   (same with -v apply=1 to save)
-- Also fixes rows with the wrong id 47 whose name was never filled in (events_2026.sql): -v wrong_id=47
\set ON_ERROR_STOP on
\if :{?apply}
\else
  \set apply 0
\endif
\if :{?wrong_id}
\else
  \set wrong_id -1
\endif
\if :{?to_id}
\else
  \echo 'Give -v to_id=<user_id> -v "to_name=<Full Name>"   (optional: -v wrong_id=47)'
  \quit
\endif
BEGIN;
\echo '=== Before: rows by author id for that name, or with the wrong id ==='
SELECT 'articles' AS t, author_user_id, author_name_cached, count(*) FROM articles
 WHERE author_name_cached = :'to_name' OR author_user_id = :wrong_id GROUP BY 1, 2, 3
UNION ALL SELECT 'events', author_user_id, author_name_cached, count(*) FROM events
 WHERE author_name_cached = :'to_name' OR author_user_id = :wrong_id GROUP BY 1, 2, 3
UNION ALL SELECT 'galleries', author_user_id, author_name_cached, count(*) FROM galleries
 WHERE author_name_cached = :'to_name' OR author_user_id = :wrong_id GROUP BY 1, 2, 3
UNION ALL SELECT 'newsletters', author_user_id, author_name_cached, count(*) FROM newsletters
 WHERE author_name_cached = :'to_name' OR author_user_id = :wrong_id GROUP BY 1, 2, 3
ORDER BY 1, 2;
UPDATE articles    SET author_user_id = :to_id, author_name_cached = :'to_name'
 WHERE (author_name_cached = :'to_name' AND author_user_id IS DISTINCT FROM :to_id) OR author_user_id = :wrong_id;
UPDATE events      SET author_user_id = :to_id, author_name_cached = :'to_name'
 WHERE (author_name_cached = :'to_name' AND author_user_id IS DISTINCT FROM :to_id) OR author_user_id = :wrong_id;
UPDATE galleries   SET author_user_id = :to_id, author_name_cached = :'to_name'
 WHERE (author_name_cached = :'to_name' AND author_user_id IS DISTINCT FROM :to_id) OR author_user_id = :wrong_id;
UPDATE newsletters SET author_user_id = :to_id, author_name_cached = :'to_name'
 WHERE (author_name_cached = :'to_name' AND author_user_id IS DISTINCT FROM :to_id) OR author_user_id = :wrong_id;
\echo '=== After ==='
SELECT 'articles' AS t, author_user_id, count(*) FROM articles WHERE author_name_cached = :'to_name' GROUP BY 1, 2
UNION ALL SELECT 'events', author_user_id, count(*) FROM events WHERE author_name_cached = :'to_name' GROUP BY 1, 2
ORDER BY 1;
\if :apply
  COMMIT;
  \echo 'Saved.'
\else
  ROLLBACK;
  \echo 'Dry run only: nothing was saved. Run again with -v apply=1 to save.'
\endif
