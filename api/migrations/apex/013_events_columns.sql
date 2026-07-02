BEGIN;

-- Core structural columns needed for indexes (Safe guards)
ALTER TABLE events ADD COLUMN IF NOT EXISTS start_at   TIMESTAMPTZ;
ALTER TABLE events ADD COLUMN IF NOT EXISTS status     VARCHAR(30)  NOT NULL DEFAULT 'draft';

-- Add columns if not already present (safe idempotent migration)
ALTER TABLE events ADD COLUMN IF NOT EXISTS event_type          VARCHAR(30)  NOT NULL DEFAULT 'other';
ALTER TABLE events ADD COLUMN IF NOT EXISTS series              VARCHAR(50);
ALTER TABLE events ADD COLUMN IF NOT EXISTS is_publicly_visible BOOLEAN      NOT NULL DEFAULT true;
ALTER TABLE events ADD COLUMN IF NOT EXISTS is_featured         BOOLEAN      NOT NULL DEFAULT false;

ALTER TABLE events ADD COLUMN IF NOT EXISTS location_summary    VARCHAR(300);
ALTER TABLE events ADD COLUMN IF NOT EXISTS province            VARCHAR(50);
ALTER TABLE events ADD COLUMN IF NOT EXISTS district            VARCHAR(100);

ALTER TABLE events ADD COLUMN IF NOT EXISTS contact_name        VARCHAR(200);
ALTER TABLE events ADD COLUMN IF NOT EXISTS contact_email       VARCHAR(200);
ALTER TABLE events ADD COLUMN IF NOT EXISTS contact_phone       VARCHAR(50);

ALTER TABLE events ADD COLUMN IF NOT EXISTS registration_url        VARCHAR(500);
ALTER TABLE events ADD COLUMN IF NOT EXISTS registration_deadline   TIMESTAMPTZ;

ALTER TABLE events ADD COLUMN IF NOT EXISTS subtitle_en    VARCHAR(500);
ALTER TABLE events ADD COLUMN IF NOT EXISTS subtitle_rw    VARCHAR(500);
ALTER TABLE events ADD COLUMN IF NOT EXISTS subtitle_fr    VARCHAR(500);

ALTER TABLE events ADD COLUMN IF NOT EXISTS description_en TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS description_rw TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS description_fr TEXT;

ALTER TABLE events ADD COLUMN IF NOT EXISTS body_en        TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS body_rw        TEXT;
ALTER TABLE events ADD COLUMN IF NOT EXISTS body_fr        TEXT;

ALTER TABLE events ADD COLUMN IF NOT EXISTS venue          VARCHAR(300);
ALTER TABLE events ADD COLUMN IF NOT EXISTS venue_address  VARCHAR(500);

ALTER TABLE events ADD COLUMN IF NOT EXISTS gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE events ADD COLUMN IF NOT EXISTS metadata       JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE events ADD COLUMN IF NOT EXISTS published_at   TIMESTAMPTZ;

-- Constraint on event_type (allowed values)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_event_type'
    ) THEN
        ALTER TABLE events ADD CONSTRAINT chk_events_event_type
            CHECK (event_type IN ('exhibition','ritf_expo','gbf','conference','workshop','webinar','trade_mission','ceremony','other'));
    END IF;
END $$;

-- Performance indexes for public filters
CREATE INDEX IF NOT EXISTS idx_events_type_start   ON events (event_type, start_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_series       ON events (series) WHERE series IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_events_status_start ON events (status, start_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_public       ON events (is_publicly_visible, status, start_at DESC)
    WHERE is_publicly_visible = true;
CREATE INDEX IF NOT EXISTS idx_events_featured     ON events (is_featured, start_at DESC)
    WHERE is_featured = true;

COMMIT;
