BEGIN;
DELETE FROM role_privileges WHERE privilege_id IN (SELECT privilege_id FROM privileges WHERE privilege_name IN ('access_manage','card_manage','report_review','system_monitor','story_manage'));
DELETE FROM privileges WHERE privilege_name IN ('access_manage','card_manage','report_review','system_monitor','story_manage');
DROP TABLE IF EXISTS security_notices, work_reports, report_templates, work_entries, business_cards, employment_cards, card_templates, role_menus, access_changes, user_privileges, user_role_grants, staff_education;
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS chk_employment_type, DROP CONSTRAINT IF EXISTS chk_work_province, DROP CONSTRAINT IF EXISTS chk_reports_to_self;
DROP INDEX IF EXISTS uq_accounts_staff_code, idx_accounts_reports_to;
ALTER TABLE accounts DROP COLUMN IF EXISTS staff_code, DROP COLUMN IF EXISTS reports_to_user_id, DROP COLUMN IF EXISTS employment_type,
  DROP COLUMN IF EXISTS contract_end_date, DROP COLUMN IF EXISTS work_location, DROP COLUMN IF EXISTS work_province,
  DROP COLUMN IF EXISTS work_district;
DROP FUNCTION IF EXISTS psf_staff_code();
COMMIT;
