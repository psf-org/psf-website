-- Reverts 046.
CREATE INDEX IF NOT EXISTS idx_events_featured_starts ON events (is_featured, starts_at DESC) WHERE is_featured = true;
CREATE INDEX IF NOT EXISTS ix_events_featured ON events (is_featured);
CREATE INDEX IF NOT EXISTS ix_events_series ON events (series);
CREATE INDEX IF NOT EXISTS ix_events_event_type ON events (event_type);
CREATE INDEX IF NOT EXISTS idx_events_public ON events (is_publicly_visible, status, start_at DESC) WHERE is_publicly_visible = true;
CREATE INDEX IF NOT EXISTS idx_events_status_start ON events (status, start_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_type_start ON events (event_type, start_at DESC);
CREATE INDEX IF NOT EXISTS idx_clusters_slug ON clusters (slug);
