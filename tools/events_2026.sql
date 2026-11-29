-- Events entered once so the new event pages have real content (Step 9). Run once, on the laptop first:
--   psql -h 127.0.0.1 -U apex_app -d psf_apex -v author_id=47 -v "author_name=William BUNINGWIRE" -f tools/events_2026.sql
-- Nothing is overwritten: an event whose slug already exists is left as it is.
--   * National Business Forum, 4 Dec 2026, Kigali Serena Hotel: PUBLISHED (details given by Gad, GUIDE-018).
--   * RITF 2025 (28th edition, 29 Jul to 17 Aug 2025, from PSF's own article): PUBLISHED, so the RITF page has its last edition
--     and can say when the next one usually is.
--   * Southern, Northern, Eastern and EAC expos 2026: DRAFTS with "exact dates to be confirmed". Open each in
--     Dashboard > Events, put the real dates and venue, add a picture, then Publish.
\set ON_ERROR_STOP 1
BEGIN;
INSERT INTO events (slug, title_en, subtitle_en, organisers, event_type, series, starts_at, ends_at, date_tbc,
                    location_name, location_address, status, is_featured, is_publicly_visible, published_at,
                    author_user_id, author_name_cached, metadata, created_at, updated_at)
VALUES
 ('national-business-forum-2026', 'National Business Forum 2026',
  'Accelerating Investment Opportunities in Key Growth Sectors to Increase Production and Productivity in Rwanda',
  'Ministry of Trade and Industry and PSF', 'forum', 'nbf',
  '2026-12-04 00:00:00+02', '2026-12-04 23:59:00+02', false,
  'Kigali Serena Hotel', 'Kigali', 'published', true, true, now(),
  :author_id, :'author_name', '{}'::jsonb, now(), now()),
 ('ritf-2025', '28th Rwanda International Trade Fair (RITF 2025)',
  'Three weeks of local and international exhibitors, B2B and B2G meetings', 'PSF', 'ritf_expo', 'ritf-expo',
  '2025-07-29 00:00:00+02', '2025-08-17 23:59:00+02', false,
  'PSF Expo Ground', 'Gikondo, Kigali', 'published', false, true, now(),
  :author_id, :'author_name', '{}'::jsonb, now(), now()),
 ('southern-province-expo-2026', 'Southern Province Expo 2026', NULL, 'PSF', 'exhibition', 'southern-expo',
  '2026-06-15 00:00:00+02', '2026-07-05 23:59:00+02', true, NULL, NULL, 'draft', false, true, NULL,
  :author_id, :'author_name', '{}'::jsonb, now(), now()),
 ('northern-province-expo-2026', 'Northern Province Expo 2026', NULL, 'PSF', 'exhibition', 'northern-expo',
  '2026-08-01 00:00:00+02', '2026-08-21 23:59:00+02', true, NULL, 'Musanze', 'draft', false, true, NULL,
  :author_id, :'author_name', '{}'::jsonb, now(), now()),
 ('eastern-province-expo-2026', 'Eastern Province Expo 2026', NULL, 'PSF', 'exhibition', 'eastern-expo',
  '2026-08-01 00:00:00+02', '2026-08-21 23:59:00+02', true, NULL, NULL, 'draft', false, true, NULL,
  :author_id, :'author_name', '{}'::jsonb, now(), now()),
 ('eac-expo-2026', 'EAC Exhibition 2026', NULL, NULL, 'exhibition', 'eac-expo',
  '2026-01-01 00:00:00+02', NULL, true, NULL, NULL, 'draft', false, true, NULL,
  :author_id, :'author_name', '{}'::jsonb, now(), now())
ON CONFLICT (slug) DO NOTHING;
SELECT slug, status, to_char(starts_at AT TIME ZONE 'Africa/Kigali', 'DD Mon YYYY') AS starts, date_tbc FROM events
WHERE slug IN ('national-business-forum-2026', 'ritf-2025', 'southern-province-expo-2026', 'northern-province-expo-2026',
               'eastern-province-expo-2026', 'eac-expo-2026') ORDER BY starts_at;
COMMIT;
