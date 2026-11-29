BEGIN;
DROP TABLE IF EXISTS event_series;
DROP INDEX IF EXISTS idx_events_series_lower;
ALTER TABLE events DROP CONSTRAINT IF EXISTS chk_events_event_type;
UPDATE events SET event_type = 'other' WHERE event_type IN ('forum', 'meeting');
ALTER TABLE events ADD CONSTRAINT chk_events_event_type CHECK (event_type IN
  ('exhibition', 'ritf_expo', 'gbf', 'conference', 'workshop', 'webinar', 'trade_mission', 'ceremony', 'other'));
ALTER TABLE events DROP COLUMN IF EXISTS organisers, DROP COLUMN IF EXISTS date_tbc;
COMMIT;
