-- 059 (GUIDE-031-Fix2): the exhibition survey. Other events (NBF, GBF, forums) keep the short form; all answers are
-- optional, typed and checked here so the data stays clean whatever the form sends.
--   improve           what could be better next time
--   biz_return        "Has the expo been worth it for your business so far?"  yes | partly | not_yet  (no amounts asked)
--   biz_gaps          what was missing (more_visitors, stand_location, promotion, buyer_meetings, logistics, other)
--   biz_gains         what they gained anyway (customers, contacts, partners, visibility, learning)
--   psf_member        yes | no | unsure;  member_category when yes;  join_interest when not a member
--   psf_knowledge     what they know about PSF (free text)
--   extra_answers     answers to the event's own questions (up to 3), {"q1": "...", "q2": "yes"}
--   lang              en | fr | rw (the language the form was filled in)
--   sms_thanked_at    when the automatic thank-you SMS went out (once per phone per event)
ALTER TABLE expo_feedback
  ADD COLUMN IF NOT EXISTS improve text,
  ADD COLUMN IF NOT EXISTS biz_return varchar(10),
  ADD COLUMN IF NOT EXISTS biz_gaps text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS biz_gains text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS psf_member varchar(8),
  ADD COLUMN IF NOT EXISTS member_category varchar(40),
  ADD COLUMN IF NOT EXISTS join_interest boolean,
  ADD COLUMN IF NOT EXISTS psf_knowledge text,
  ADD COLUMN IF NOT EXISTS extra_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS lang varchar(2) NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS sms_thanked_at timestamptz;

DO $$ BEGIN
  ALTER TABLE expo_feedback ADD CONSTRAINT expo_feedback_improve_len CHECK (improve IS NULL OR length(improve) <= 2000);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE expo_feedback ADD CONSTRAINT expo_feedback_biz_return_check CHECK (biz_return IS NULL OR biz_return IN ('yes', 'partly', 'not_yet'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE expo_feedback ADD CONSTRAINT expo_feedback_biz_gaps_check CHECK (
    biz_gaps <@ ARRAY['more_visitors', 'stand_location', 'promotion', 'buyer_meetings', 'logistics', 'other']::text[]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE expo_feedback ADD CONSTRAINT expo_feedback_biz_gains_check CHECK (
    biz_gains <@ ARRAY['customers', 'contacts', 'partners', 'visibility', 'learning']::text[]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE expo_feedback ADD CONSTRAINT expo_feedback_member_check CHECK (psf_member IS NULL OR psf_member IN ('yes', 'no', 'unsure'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE expo_feedback ADD CONSTRAINT expo_feedback_member_cat_check CHECK (
    member_category IS NULL OR (psf_member = 'yes' AND member_category IN ('ordinary', 'indashyikirwa', 'golden_circle', 'association', 'not_sure')));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE expo_feedback ADD CONSTRAINT expo_feedback_knowledge_len CHECK (psf_knowledge IS NULL OR length(psf_knowledge) <= 1000);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE expo_feedback ADD CONSTRAINT expo_feedback_extra_obj CHECK (jsonb_typeof(extra_answers) = 'object');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE expo_feedback ADD CONSTRAINT expo_feedback_lang_check CHECK (lang IN ('en', 'fr', 'rw'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_expo_feedback_thanked ON expo_feedback (event_id, phone) WHERE sms_thanked_at IS NOT NULL;
