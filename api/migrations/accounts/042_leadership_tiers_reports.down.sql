-- Reverts 042. Departments created by 042 are kept because staff may already belong to them.
BEGIN;
UPDATE positions SET metadata = metadata - 'leadership_tier' - 'leadership_order';
UPDATE positions SET position_name = 'Executive Advisor to the CEO 1' WHERE position_code = 'PS04' AND position_name = 'Executive Advisor to the CEO';
UPDATE positions SET position_name = 'Legal Advisor' WHERE position_code = 'PS19' AND position_name = 'Legal Officer';
UPDATE positions SET position_name = 'Provincial Coordinator @Kigali' WHERE position_code = 'PS40' AND position_name = 'Kigali City Coordinator';
UPDATE positions SET position_name = 'Provincial Coordinator @' || substring(position_name FROM 'Regional Manager, (.*) Province$')
WHERE position_code IN ('PS41', 'PS42', 'PS43', 'PS44') AND position_name LIKE 'Regional Manager, % Province';
UPDATE positions SET position_name = 'District Manager @' || substring(position_name FROM 'District Manager, (.*)$')
WHERE position_name LIKE 'District Manager, %';
DELETE FROM role_privileges WHERE privilege_id IN (SELECT privilege_id FROM privileges WHERE privilege_name = 'report_template_manage');
DELETE FROM user_privileges WHERE privilege_id IN (SELECT privilege_id FROM privileges WHERE privilege_name = 'report_template_manage');
DELETE FROM privileges WHERE privilege_name = 'report_template_manage';
ALTER TABLE report_templates DROP CONSTRAINT IF EXISTS chk_report_template_periods;
ALTER TABLE report_templates DROP COLUMN IF EXISTS period_types;
COMMIT;
