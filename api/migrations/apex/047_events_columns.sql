-- 047_events_columns.sql (psf_apex)
-- Brings events to the production shape on every database. Production already has all of this (no-op there);
-- a database built from 001 was missing the columns added by hand in 2026 (body, venue, contacts, gallery).
BEGIN;
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS start_at timestamptz,
  ADD COLUMN IF NOT EXISTS location_summary varchar(300),
  ADD COLUMN IF NOT EXISTS province varchar(50),
  ADD COLUMN IF NOT EXISTS district varchar(100),
  ADD COLUMN IF NOT EXISTS contact_name varchar(200),
  ADD COLUMN IF NOT EXISTS contact_email varchar(200),
  ADD COLUMN IF NOT EXISTS contact_phone varchar(50),
  ADD COLUMN IF NOT EXISTS registration_deadline timestamptz,
  ADD COLUMN IF NOT EXISTS subtitle_en varchar(500),
  ADD COLUMN IF NOT EXISTS subtitle_rw varchar(500),
  ADD COLUMN IF NOT EXISTS subtitle_fr varchar(500),
  ADD COLUMN IF NOT EXISTS body_en text,
  ADD COLUMN IF NOT EXISTS body_rw text,
  ADD COLUMN IF NOT EXISTS body_fr text,
  ADD COLUMN IF NOT EXISTS venue varchar(300),
  ADD COLUMN IF NOT EXISTS venue_address varchar(500),
  ADD COLUMN IF NOT EXISTS gallery_images jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_event_type') THEN
    ALTER TABLE events ADD CONSTRAINT chk_events_event_type CHECK (event_type IN
      ('exhibition', 'ritf_expo', 'gbf', 'conference', 'workshop', 'webinar', 'trade_mission', 'ceremony', 'other'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_slug') THEN
    ALTER TABLE events ADD CONSTRAINT chk_events_slug CHECK (slug ~ '^[a-z0-9-]+$');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_events_public_starts ON events (is_publicly_visible, status, starts_at DESC) WHERE is_publicly_visible = true;
CREATE INDEX IF NOT EXISTS idx_events_status_starts ON events (status, starts_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_type_starts ON events (event_type, starts_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_series ON events (series) WHERE series IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_events_published ON events (published_at DESC) WHERE status = 'published';
COMMIT;
