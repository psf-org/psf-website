BEGIN;

CREATE TABLE IF NOT EXISTS signing_keys (
  key_id varchar(26) PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  algorithm varchar(20) NOT NULL DEFAULT 'Ed25519',
  public_key text NOT NULL,
  encrypted_private_key text NOT NULL,
  kdf_salt text NOT NULL,
  fingerprint varchar(64) NOT NULL UNIQUE,
  provider varchar(20) NOT NULL DEFAULT 'psf-local',
  failed_attempts smallint NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_reason text
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_one_active_signing_key ON signing_keys (user_id) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS document_signatures (
  signature_id bigserial PRIMARY KEY,
  document_type varchar(30) NOT NULL,
  document_id bigint NOT NULL,
  document_sha256 varchar(64) NOT NULL,
  purpose varchar(12) NOT NULL CHECK (purpose IN ('prepared','reviewed','approved')),
  signer_user_id bigint NOT NULL REFERENCES accounts(user_id) ON DELETE RESTRICT,
  signer_name varchar(300) NOT NULL,
  signer_title varchar(200),
  key_id varchar(26) NOT NULL REFERENCES signing_keys(key_id) ON DELETE RESTRICT,
  signed_payload text NOT NULL,
  signature text NOT NULL,
  verify_token varchar(40) NOT NULL UNIQUE,
  ip_address varchar(64),
  signed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_signature_once UNIQUE (document_type, document_id, purpose, signer_user_id, document_sha256)
);
CREATE INDEX IF NOT EXISTS idx_signatures_document ON document_signatures (document_type, document_id);

CREATE OR REPLACE FUNCTION forbid_signature_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'document signatures are append-only';
END $$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_signatures_append_only') THEN
    CREATE TRIGGER trg_signatures_append_only BEFORE UPDATE OR DELETE ON document_signatures
      FOR EACH ROW EXECUTE FUNCTION forbid_signature_change();
  END IF;
END $$;

COMMIT;
