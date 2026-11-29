BEGIN;

DROP INDEX IF EXISTS uq_tm_registration_email;
ALTER TABLE trade_missions ADD COLUMN IF NOT EXISTS is_publicly_visible BOOLEAN NOT NULL DEFAULT false;
UPDATE trade_missions SET is_publicly_visible = (visibility = 'public');
DROP INDEX IF EXISTS idx_tm_public;
CREATE INDEX idx_tm_public ON trade_missions (is_publicly_visible, status, departure_date DESC)
    WHERE is_publicly_visible = true AND status IN ('open', 'closed', 'completed');
DROP INDEX IF EXISTS uq_tm_share_token;
ALTER TABLE trade_missions DROP CONSTRAINT IF EXISTS chk_tm_visibility;
ALTER TABLE trade_missions DROP COLUMN IF EXISTS share_token, DROP COLUMN IF EXISTS visibility;

COMMIT;
