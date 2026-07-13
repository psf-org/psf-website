BEGIN;
ALTER TABLE events ADD COLUMN IF NOT EXISTS event_type VARCHAR(40) NOT NULL DEFAULT 'other';
ALTER TABLE events ADD COLUMN IF NOT EXISTS series VARCHAR(40);
CREATE INDEX IF NOT EXISTS ix_events_event_type ON events (event_type);
CREATE INDEX IF NOT EXISTS ix_events_series ON events (series);
CREATE INDEX IF NOT EXISTS ix_events_featured ON events (is_featured);
-- normalize any legacy casing
UPDATE events SET event_type = LOWER(event_type);
UPDATE events SET series = LOWER(series) WHERE series IS NOT NULL;
COMMIT;
