-- 054_cluster_pages.down.sql: removes the exhibition feedback table (cluster texts stay: they are ordinary content).
BEGIN;
DROP TABLE IF EXISTS expo_feedback;
COMMIT;
