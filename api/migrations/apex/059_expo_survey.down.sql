DROP INDEX IF EXISTS idx_expo_feedback_thanked;
ALTER TABLE expo_feedback
  DROP CONSTRAINT IF EXISTS expo_feedback_improve_len, DROP CONSTRAINT IF EXISTS expo_feedback_biz_return_check,
  DROP CONSTRAINT IF EXISTS expo_feedback_biz_gaps_check, DROP CONSTRAINT IF EXISTS expo_feedback_biz_gains_check,
  DROP CONSTRAINT IF EXISTS expo_feedback_member_check, DROP CONSTRAINT IF EXISTS expo_feedback_member_cat_check,
  DROP CONSTRAINT IF EXISTS expo_feedback_knowledge_len, DROP CONSTRAINT IF EXISTS expo_feedback_extra_obj,
  DROP CONSTRAINT IF EXISTS expo_feedback_lang_check,
  DROP COLUMN IF EXISTS improve, DROP COLUMN IF EXISTS biz_return, DROP COLUMN IF EXISTS biz_gaps, DROP COLUMN IF EXISTS biz_gains,
  DROP COLUMN IF EXISTS psf_member, DROP COLUMN IF EXISTS member_category, DROP COLUMN IF EXISTS join_interest,
  DROP COLUMN IF EXISTS psf_knowledge, DROP COLUMN IF EXISTS extra_answers, DROP COLUMN IF EXISTS lang,
  DROP COLUMN IF EXISTS sms_thanked_at;
