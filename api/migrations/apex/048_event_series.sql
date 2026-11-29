-- 048_event_series.sql (psf_apex)
-- Recurring events (RITF Expo, provincial expos, GBF, NBF …) become data, not pages:
--   event_series  one row per recurring event; its public page is /events/series/<series_key>
--   events.date_tbc   true = exact dates not fixed yet, the public site shows only the month
--   events.organisers "Ministry of Trade and Industry and PSF" under the title
--   event types 'forum' and 'meeting' added.
-- Rerun-safe.
BEGIN;
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS date_tbc boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS organisers varchar(300);

ALTER TABLE events DROP CONSTRAINT IF EXISTS chk_events_event_type;
ALTER TABLE events ADD CONSTRAINT chk_events_event_type CHECK (event_type IN
  ('exhibition', 'ritf_expo', 'gbf', 'forum', 'conference', 'workshop', 'webinar', 'meeting', 'trade_mission', 'ceremony', 'other'));

CREATE TABLE IF NOT EXISTS event_series (
  series_key      varchar(50)  PRIMARY KEY CHECK (series_key ~ '^[a-z0-9-]+$'),
  name            varchar(200) NOT NULL,
  short_name      varchar(40),
  kind            varchar(20)  NOT NULL DEFAULT 'other' CHECK (kind IN ('exhibition', 'forum', 'other')),
  description_en  text,
  usual_months    varchar(80),
  usual_venue     varchar(300),
  usual_weeks     smallint CHECK (usual_weeks IS NULL OR usual_weeks BETWEEN 1 AND 12),
  display_order   integer      NOT NULL DEFAULT 100,
  is_active       boolean      NOT NULL DEFAULT true,
  created_at      timestamptz  NOT NULL DEFAULT now(),
  updated_at      timestamptz  NOT NULL DEFAULT now()
);

INSERT INTO event_series (series_key, name, short_name, kind, description_en, usual_months, usual_venue, usual_weeks, display_order) VALUES
 ('ritf-expo', 'Rwanda International Trade Fair', 'RITF Expo', 'exhibition',
  'The largest trade fair in Rwanda, organised by PSF every year since 1998: local and international exhibitors, B2B and B2G meetings.',
  'late July to mid August', 'PSF Expo Ground, Gikondo, Kigali', 3, 10),
 ('southern-expo', 'Southern Province Expo', 'Southern Expo', 'exhibition',
  'Provincial trade exhibition of the Southern Province.', 'June to July', NULL, 3, 20),
 ('northern-expo', 'Northern Province Expo', 'Northern Expo', 'exhibition',
  'Provincial trade exhibition of the Northern Province, held in Musanze.', 'August', 'Musanze', 3, 30),
 ('eastern-expo', 'Eastern Province Expo', 'Eastern Expo', 'exhibition',
  'Provincial trade exhibition of the Eastern Province.', 'August', NULL, 3, 40),
 ('eac-expo', 'EAC Exhibition', 'EAC Expo', 'exhibition',
  'East African Community trade exhibition with PSF participation.', NULL, NULL, NULL, 50),
 ('nbf', 'National Business Forum', 'NBF', 'forum',
  'Annual forum where the private sector and Government agree on actions to grow investment, production and productivity.',
  'December', 'Kigali', 1, 60),
 ('gbf', 'Global Business Forum', 'GBF', 'forum',
  'International forum of business leaders, policymakers and partners on trade and investment in Rwanda and the region.',
  NULL, NULL, 1, 70)
ON CONFLICT (series_key) DO NOTHING;

-- Events already tagged with a series that is not in the table yet get a row, so nothing disappears.
INSERT INTO event_series (series_key, name, kind)
SELECT DISTINCT lower(e.series), initcap(replace(lower(e.series), '-', ' ')),
       CASE WHEN e.event_type IN ('exhibition', 'ritf_expo') THEN 'exhibition' WHEN e.event_type IN ('gbf', 'forum') THEN 'forum' ELSE 'other' END
FROM events e
WHERE e.series IS NOT NULL AND e.series <> '' AND lower(e.series) ~ '^[a-z0-9-]+$'
ON CONFLICT (series_key) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_events_series_lower ON events (lower(series));
DROP TRIGGER IF EXISTS trg_event_series_updated_at ON event_series;
CREATE TRIGGER trg_event_series_updated_at BEFORE UPDATE ON event_series FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
COMMIT;
