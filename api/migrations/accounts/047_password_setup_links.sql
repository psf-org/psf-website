-- 047_password_setup_links.sql (psf_accounts)
-- One-time "set your password" links sent to staff by SMS or WhatsApp (GUIDE-022). Only the SHA-256 of the
-- token is stored; a link works once, expires (default 7 days), and a new link for the same person cancels the old.
BEGIN;
CREATE TABLE IF NOT EXISTS password_setup_links (
  link_id            BIGSERIAL PRIMARY KEY,
  user_id            BIGINT      NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  token_hash         CHAR(64)    NOT NULL UNIQUE,
  channel            VARCHAR(20) NOT NULL DEFAULT 'sms',
  expires_at         TIMESTAMPTZ NOT NULL,
  used_at            TIMESTAMPTZ,
  cancelled_at       TIMESTAMPTZ,
  created_by_user_id BIGINT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS password_setup_links_user_idx ON password_setup_links (user_id, created_at DESC);
COMMIT;
