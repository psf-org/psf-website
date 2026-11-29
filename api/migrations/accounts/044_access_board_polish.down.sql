BEGIN;
DROP TRIGGER IF EXISTS trg_privileges_super_admin ON privileges;
DROP FUNCTION IF EXISTS grant_new_privilege_to_super_admin();
UPDATE positions SET position_name = 'Vice Chairperson I' WHERE position_code = 'BD02';
UPDATE positions SET position_name = 'Vice Chairperson II' WHERE position_code = 'BD03';
COMMIT;
