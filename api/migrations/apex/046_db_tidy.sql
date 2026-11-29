-- 046: drop duplicate indexes and indexes on legacy event columns the API no longer reads
-- (it uses starts_at and is_publicly_visible; start_at stays as a column for old data). Safe to re-run. Run as apex_app.
BEGIN;
DROP INDEX IF EXISTS idx_events_featured_starts;   -- identical to idx_events_featured
DROP INDEX IF EXISTS ix_events_featured;           -- partial idx_events_featured serves featured lookups
DROP INDEX IF EXISTS ix_events_series;             -- partial idx_events_series serves series lookups
DROP INDEX IF EXISTS ix_events_event_type;         -- prefix of idx_events_type_starts
DROP INDEX IF EXISTS idx_events_public;            -- on start_at (legacy); idx_events_public_starts is used
DROP INDEX IF EXISTS idx_events_status_start;      -- on start_at (legacy); idx_events_status_starts is used
DROP INDEX IF EXISTS idx_events_type_start;        -- on start_at (legacy); idx_events_type_starts is used
DROP INDEX IF EXISTS idx_clusters_slug;            -- same as clusters_slug_key (unique)
COMMIT;

ANALYZE events;
ANALYZE clusters;
ANALYZE page_views;
