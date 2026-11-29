-- 042: leadership tiers on positions, public position names, Health Scheme and Entrepreneurs Desk departments,
-- report template manager privilege, report templates per period type.
-- Safe to re-run. Run as accounts_app.
BEGIN;

-- 1. Which page section a position appears in (ceo, deputy, executive, director, senior).
--    Only filled where not set, so changes made later in the admin (Positions page) are kept.
UPDATE positions p
SET metadata = p.metadata || jsonb_build_object('leadership_tier', v.tier, 'leadership_order', v.ord)
FROM (VALUES
  ('PS01', 'ceo', 1),
  ('PS03', 'executive', 1), ('PS02', 'executive', 2),
  ('PS09', 'director', 1), ('DR01', 'director', 1),
  ('PS08', 'director', 2), ('PS07', 'director', 2), ('DR02', 'director', 2),
  ('PS11', 'director', 3), ('DR03', 'director', 3),
  ('PS10', 'director', 4), ('DR05', 'director', 4),
  ('PS15', 'director', 5), ('DR04', 'director', 5),
  ('PS12', 'director', 6), ('PS13', 'director', 7),
  ('PS05', 'director', 8), ('PS06', 'director', 9),
  ('PS04', 'senior', 1), ('PS19', 'senior', 2), ('PS30', 'senior', 3),
  ('PS22', 'senior', 4), ('PS33', 'senior', 5), ('PS102', 'senior', 6)
) AS v(code, tier, ord)
WHERE p.position_code = v.code AND NOT (p.metadata ? 'leadership_tier');

-- 2. Names as HR uses them (staff list of 19 Oct 2026).
UPDATE positions SET position_name = 'Executive Advisor to the CEO' WHERE position_code = 'PS04' AND position_name = 'Executive Advisor to the CEO 1';
UPDATE positions SET position_name = 'Legal Officer' WHERE position_code = 'PS19' AND position_name = 'Legal Advisor';
UPDATE positions SET position_name = 'Kigali City Coordinator' WHERE position_code = 'PS40' AND position_name LIKE '%@%';
UPDATE positions SET position_name = 'Regional Manager, ' || substring(position_name FROM '@(.*)$') || ' Province'
WHERE position_code IN ('PS41', 'PS42', 'PS43', 'PS44') AND position_name LIKE 'Provincial Coordinator @%';
UPDATE positions SET position_name = 'District Manager, ' || substring(position_name FROM '@(.*)$')
WHERE position_name LIKE 'District Manager @%';

-- 3. Departments in the staff list that did not exist yet. The IT unit sits under Operations.
DO $$
DECLARE
  d record;
  next_code text;
BEGIN
  FOR d IN SELECT * FROM (VALUES ('PSF Health Scheme', 'HS', 'Medical cover scheme for PSF members and their employees', 9),
                                 ('Entrepreneurs Desk', 'ED', 'Support desk for entrepreneurs and small businesses', 10)) AS t(name, acronym, descr, ord)
  LOOP
    IF NOT EXISTS (SELECT 1 FROM departments WHERE lower(department_name) = lower(d.name) OR department_acronym = d.acronym) THEN
      SELECT 'DP' || lpad((coalesce(max(substring(department_code FROM 3)::int), 0) + 1)::text, 2, '0') INTO next_code
      FROM departments WHERE department_code ~ '^DP[0-9]+$';
      INSERT INTO departments (department_code, department_name, department_acronym, department_description, display_order)
      VALUES (next_code, d.name, d.acronym, d.descr, d.ord);
    END IF;
  END LOOP;
END $$;
UPDATE departments SET parent_department_code = 'DP03'
WHERE department_code = 'DP07' AND parent_department_code IS NULL AND EXISTS (SELECT 1 FROM departments WHERE department_code = 'DP03');

-- 4. Report templates: who may edit them organisation-wide, and which periods each template serves.
INSERT INTO privileges (privilege_name, privilege_description, category, is_system_privilege) VALUES
  ('report_template_manage', 'Create and edit report templates for every department (Monitoring & Evaluation, admins)', 'reports', false)
ON CONFLICT (privilege_name) DO NOTHING;

INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT r.role_code, p.privilege_id, now()
FROM (VALUES ('R01'), ('R02')) AS v(role_code)
JOIN roles r ON r.role_code = v.role_code
JOIN privileges p ON p.privilege_name = 'report_template_manage'
WHERE NOT EXISTS (SELECT 1 FROM role_privileges rp WHERE rp.role_code = r.role_code AND rp.privilege_id = p.privilege_id);

ALTER TABLE report_templates ADD COLUMN IF NOT EXISTS period_types text[] NOT NULL DEFAULT ARRAY['weekly', 'monthly', 'quarterly', 'yearly'];
ALTER TABLE report_templates DROP CONSTRAINT IF EXISTS chk_report_template_periods;
ALTER TABLE report_templates ADD CONSTRAINT chk_report_template_periods
  CHECK (cardinality(period_types) > 0 AND period_types <@ ARRAY['weekly', 'monthly', 'quarterly', 'yearly']);

COMMIT;
