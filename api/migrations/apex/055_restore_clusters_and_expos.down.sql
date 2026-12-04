-- 055 down: removes only the placeholder expo editions it added (clusters and texts are ordinary content).
BEGIN;
DELETE FROM events WHERE metadata->>'placeholder' = 'true' AND view_count = 0;
COMMIT;
