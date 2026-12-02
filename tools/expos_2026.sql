-- 2026 exhibitions and the NBF date change (GUIDE-022), psf_apex. Safe to run twice; dry run by default.
--   psql -h 127.0.0.1 -U apex_app -d psf_apex -v author_id=150 -v "author_name=William BUNINGWIRE" -f tools/expos_2026.sql
--   (same + -v apply=1 to save; anywhere: bash tools/psql.sh apex -v author_id=150 ... -f tools/expos_2026.sql)
-- What it does:
--   * National Business Forum 2026: postponed to 10 December 2026 (Gad, GUIDE-022).
--   * 29th Rwanda International Trade Fair (RITF 2026): 28 July to 17 August 2026, PSF Expo Ground Gikondo, PUBLISHED
--     (dates from the Embassy of Rwanda in Germany's 2026 exhibition list).
--   * Northern Province Expo 2026: starts 14 December 2026 (GUIDE-022), PUBLISHED so it is advertised early.
--     End date and venue: fill them in Dashboard > Events.
--   * Western Province Expo 2026 (Rubavu Beach Expo): new DRAFT, dates to be confirmed, with its own series page.
--   * Southern and Eastern Province Expos 2026: dates are not known to me; set them in Dashboard > Events, then Publish.
\set ON_ERROR_STOP on
\if :{?apply}
\else
  \set apply 0
\endif
BEGIN;
INSERT INTO event_series (series_key, name, short_name, kind, description_en, usual_months, display_order, is_active, created_at, updated_at)
VALUES ('western-expo', 'Western Province Expo (Rubavu Beach Expo)', 'Western Expo', 'exhibition',
        'Provincial trade exhibition of the Western Province, on the shore of Lake Kivu.', NULL, 45, true, now(), now())
ON CONFLICT (series_key) DO NOTHING;

UPDATE events SET starts_at = '2026-12-10 08:00:00+02', start_at = '2026-12-10 08:00:00+02',
                  ends_at = '2026-12-10 18:00:00+02', date_tbc = false, updated_at = now()
WHERE slug = 'national-business-forum-2026';

INSERT INTO events (slug, title_en, subtitle_en, organisers, event_type, series, starts_at, start_at, ends_at, date_tbc,
                    location_name, location_address, venue, status, is_featured, is_publicly_visible, published_at,
                    author_user_id, author_name_cached, metadata, created_at, updated_at)
VALUES ('ritf-2026', '29th Rwanda International Trade Fair (RITF 2026)',
        'Three weeks of local and international exhibitors, B2B and B2G meetings', 'PSF', 'ritf_expo', 'ritf-expo',
        '2026-07-28 00:00:00+02', '2026-07-28 00:00:00+02', '2026-08-17 23:59:00+02', false,
        'PSF Expo Ground', 'Gikondo, Kigali', 'PSF Expo Ground, Gikondo', 'published', false, true, '2026-06-01 09:00:00+02',
        :author_id, :'author_name', '{}'::jsonb, now(), now())
ON CONFLICT (slug) DO NOTHING;

UPDATE events SET starts_at = '2026-12-14 08:00:00+02', start_at = '2026-12-14 08:00:00+02', ends_at = NULL, date_tbc = false,
                  status = 'published', published_at = coalesce(published_at, now()), updated_at = now()
WHERE slug = 'northern-province-expo-2026';

INSERT INTO events (slug, title_en, organisers, event_type, series, starts_at, start_at, date_tbc, location_address,
                    status, is_publicly_visible, author_user_id, author_name_cached, metadata, created_at, updated_at)
VALUES ('western-province-expo-2026', 'Western Province Expo 2026 (Rubavu Beach Expo)', 'PSF', 'exhibition', 'western-expo',
        '2026-12-20 00:00:00+02', '2026-12-20 00:00:00+02', true, 'Rubavu', 'draft', true, :author_id, :'author_name', '{}'::jsonb, now(), now())
ON CONFLICT (slug) DO NOTHING;

\echo '=== 2026 exhibitions and forums, date by date ==='
SELECT to_char(coalesce(start_at, starts_at) AT TIME ZONE 'Africa/Kigali', 'DD Mon YYYY') AS starts,
       CASE WHEN date_tbc THEN 'date TBC' ELSE '' END AS tbc, title_en, status
FROM events WHERE coalesce(start_at, starts_at) >= '2026-01-01' AND coalesce(start_at, starts_at) < '2027-01-01'
ORDER BY coalesce(start_at, starts_at);
\if :apply
  COMMIT;
  \echo 'Saved.'
\else
  ROLLBACK;
  \echo 'Dry run only: nothing was saved. Run again with -v apply=1 to save.'
\endif
