-- Change the date and/or author of an article that was published now but belongs to an earlier day (psf_apex).
-- The public site sorts news by published_at, so the article moves to its real place in "recent posts".
-- Dry run by default; save with -v apply=1. Find the article's web address (slug) in its public URL:
--   psf.org.rw/publications/<slug>
--
--   psql -h 127.0.0.1 -U apex_app -d psf_apex -v slug=psf-hosts-brazilian-investors -v "date=2026-10-14 09:00" -f tools/set_publish_meta.sql
--   psql ... -v slug=... -v "date=2026-10-14 09:00" -v author_id=150 -v "author_name=William BUNINGWIRE" -v apply=1 -f tools/set_publish_meta.sql
-- date is Kigali time. author_id / author_name are optional (get the id: SELECT user_id, full_name FROM accounts ... in psf_accounts).
-- Easiest (laptop or server, no password to type): bash tools/psql.sh apex -v slug=... -v "date=..." -f tools/set_publish_meta.sql
-- On the server first: sudo -iu psfuser   then: cd /opt/apps/psf-site
\set ON_ERROR_STOP on
\if :{?slug}
\else
  \echo 'Give -v slug=<article web address> and -v "date=YYYY-MM-DD HH:MM"'
  \quit
\endif
\if :{?apply}
\else
  \set apply 0
\endif
\if :{?author_id}
\else
  \set author_id ''
\endif
\if :{?author_name}
\else
  \set author_name ''
\endif
\if :{?date}
\else
  \set date ''
\endif
BEGIN;
\echo '=== Before ==='
SELECT article_id, slug, status, to_char(published_at AT TIME ZONE 'Africa/Kigali', 'YYYY-MM-DD HH24:MI') AS published_kigali,
       author_user_id, author_name_cached FROM articles WHERE slug = :'slug';
UPDATE articles SET
  published_at = CASE WHEN :'date' = '' THEN published_at ELSE (:'date')::timestamp AT TIME ZONE 'Africa/Kigali' END,
  created_at   = CASE WHEN :'date' = '' THEN created_at ELSE LEAST(created_at, (:'date')::timestamp AT TIME ZONE 'Africa/Kigali') END,
  author_user_id = CASE WHEN :'author_id' = '' THEN author_user_id ELSE (:'author_id')::bigint END,
  author_name_cached = CASE WHEN :'author_name' = '' THEN author_name_cached ELSE :'author_name' END,
  updated_at = now()
WHERE slug = :'slug';
\echo '=== After ==='
SELECT article_id, slug, to_char(published_at AT TIME ZONE 'Africa/Kigali', 'YYYY-MM-DD HH24:MI') AS published_kigali,
       author_user_id, author_name_cached FROM articles WHERE slug = :'slug';
\if :apply
  COMMIT;
  \echo 'Saved. The site shows it within a minute (or Dashboard > the article > Save to refresh at once).'
\else
  ROLLBACK;
  \echo 'Dry run only: nothing was saved. Run again with -v apply=1 to save.'
\endif
