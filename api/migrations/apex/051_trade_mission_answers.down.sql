BEGIN;
ALTER TABLE trade_mission_registrations DROP COLUMN IF EXISTS answers;
COMMIT;
