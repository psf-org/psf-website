BEGIN;
DROP TABLE IF EXISTS document_signatures;
DROP FUNCTION IF EXISTS forbid_signature_change();
DROP TABLE IF EXISTS signing_keys;
COMMIT;
