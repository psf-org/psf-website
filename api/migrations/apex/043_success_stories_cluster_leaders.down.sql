BEGIN;
DROP TABLE IF EXISTS success_stories;
ALTER TABLE cluster_leaders DROP COLUMN IF EXISTS organization;
DELETE FROM cluster_leaders WHERE staff_user_id IS NULL;
ALTER TABLE cluster_leaders ALTER COLUMN staff_user_id SET NOT NULL;
COMMIT;
