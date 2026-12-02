-- 053_event_contact_phone.sql (psf_apex)
-- GUIDE-024: exhibition cards show a contact e-mail AND phone.
BEGIN;
ALTER TABLE events ADD COLUMN IF NOT EXISTS contact_phone varchar(40);
COMMIT;
