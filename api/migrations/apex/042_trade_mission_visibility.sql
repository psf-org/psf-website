BEGIN;

ALTER TABLE trade_missions
    ADD COLUMN IF NOT EXISTS visibility  VARCHAR(10) NOT NULL DEFAULT 'hidden',
    ADD COLUMN IF NOT EXISTS share_token VARCHAR(64);

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_name = 'trade_missions' AND column_name = 'is_publicly_visible') THEN
        UPDATE trade_missions SET visibility = 'public' WHERE is_publicly_visible AND visibility = 'hidden';
    END IF;
END $$;

UPDATE trade_missions
   SET share_token = replace(gen_random_uuid()::text, '-', '')
 WHERE share_token IS NULL;

ALTER TABLE trade_missions ALTER COLUMN share_token SET NOT NULL;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tm_visibility') THEN
        ALTER TABLE trade_missions ADD CONSTRAINT chk_tm_visibility CHECK (visibility IN ('public', 'link', 'hidden'));
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_tm_share_token ON trade_missions (share_token);

DROP INDEX IF EXISTS idx_tm_public;
CREATE INDEX IF NOT EXISTS idx_tm_public ON trade_missions (status, departure_date DESC)
    WHERE visibility = 'public' AND status IN ('open', 'closed', 'completed');

ALTER TABLE trade_missions DROP COLUMN IF EXISTS is_publicly_visible;

CREATE UNIQUE INDEX IF NOT EXISTS uq_tm_registration_email
    ON trade_mission_registrations (mission_id, lower(registrant_email))
    WHERE status <> 'cancelled';

COMMIT;
