BEGIN;
DROP TABLE IF EXISTS posters;
DROP INDEX IF EXISTS idx_ai_inquiries_reusable;
ALTER TABLE ai_inquiries DROP COLUMN IF EXISTS auto_answer, DROP COLUMN IF EXISTS answer_source, DROP COLUMN IF EXISTS confidence,
  DROP COLUMN IF EXISTS topic, DROP COLUMN IF EXISTS is_reusable, DROP COLUMN IF EXISTS answered_by_user_id,
  DROP COLUMN IF EXISTS answered_by_name_cached;
COMMIT;
