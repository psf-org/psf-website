-- 051_trade_mission_answers.sql (psf_apex)
-- Trade-mission application forms with fields the organiser chooses (GUIDE-022). The form's field list lives in
-- trade_missions.metadata -> 'form'; answers to the extra fields are kept per registration here.
BEGIN;
ALTER TABLE trade_mission_registrations ADD COLUMN IF NOT EXISTS answers JSONB NOT NULL DEFAULT '{}'::jsonb;
COMMIT;
