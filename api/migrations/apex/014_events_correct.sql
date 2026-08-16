BEGIN;

-- Semantic categorization (needed by the public events pages)
ALTER TABLE events ADD COLUMN IF NOT EXISTS event_type          VARCHAR(30)  NOT NULL DEFAULT 'other';
ALTER TABLE events ADD COLUMN IF NOT EXISTS series              VARCHAR(50);

-- Multilang subtitle
ALTER TABLE events ADD COLUMN IF NOT EXISTS subtitle_en         VARCHAR(500);
ALTER TABLE events ADD COLUMN IF NOT EXISTS subtitle_rw         VARCHAR(500);
ALTER TABLE events ADD COLUMN IF NOT EXISTS subtitle_fr         VARCHAR(500);

-- Public visibility flag
ALTER TABLE events ADD COLUMN IF NOT EXISTS is_publicly_visible BOOLEAN      NOT NULL DEFAULT true;

-- Optional contact overrides (usually cached from organizer profile)
ALTER TABLE events ADD COLUMN IF NOT EXISTS contact_email       VARCHAR(200);

-- Constraint on event_type
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_events_event_type') THEN
        ALTER TABLE events ADD CONSTRAINT chk_events_event_type
            CHECK (event_type IN ('exhibition','ritf_expo','gbf','conference','workshop','webinar','trade_mission','ceremony','other'));
    END IF;
END $$;

-- Indexes — using ACTUAL column name starts_at (this is where Doc 20 broke)
CREATE INDEX IF NOT EXISTS idx_events_type_starts     ON events (event_type, starts_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_series          ON events (series) WHERE series IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_events_status_starts   ON events (status, starts_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_public_starts   ON events (is_publicly_visible, status, starts_at DESC)
    WHERE is_publicly_visible = true;
CREATE INDEX IF NOT EXISTS idx_events_featured_starts ON events (is_featured, starts_at DESC)
    WHERE is_featured = true;

COMMIT;
