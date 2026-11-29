BEGIN;
ALTER TABLE inbox_messages DROP CONSTRAINT IF EXISTS chk_inbox_has_contact;
ALTER TABLE inbox_messages ADD CONSTRAINT chk_inbox_has_contact
  CHECK (category <> 'contact' OR submitter_email IS NOT NULL OR submitter_phone IS NOT NULL);
COMMIT;
