BEGIN;

CREATE OR REPLACE FUNCTION psf_staff_code() RETURNS varchar AS $$
DECLARE
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  code text;
BEGIN
  LOOP
    code := 'PSF-';
    FOR i IN 1..6 LOOP
      code := code || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM accounts WHERE staff_code = code);
  END LOOP;
  RETURN code;
END $$ LANGUAGE plpgsql VOLATILE;

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS staff_code varchar(10);
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS reports_to_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS employment_type varchar(20);
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS contract_end_date date;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS work_location varchar(120);
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS work_province varchar(30);
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS work_district varchar(40);

UPDATE accounts SET staff_code = psf_staff_code() WHERE staff_code IS NULL;
ALTER TABLE accounts ALTER COLUMN staff_code SET DEFAULT psf_staff_code();
ALTER TABLE accounts ALTER COLUMN staff_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_accounts_staff_code ON accounts (staff_code);
CREATE INDEX IF NOT EXISTS idx_accounts_reports_to ON accounts (reports_to_user_id) WHERE reports_to_user_id IS NOT NULL;

ALTER TABLE accounts DROP CONSTRAINT IF EXISTS chk_employment_type;
ALTER TABLE accounts ADD CONSTRAINT chk_employment_type CHECK (employment_type IS NULL OR employment_type IN ('permanent','fixed_term','probation','intern','consultant','volunteer'));
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS chk_work_province;
ALTER TABLE accounts ADD CONSTRAINT chk_work_province CHECK (work_province IS NULL OR work_province IN ('Kigali','Northern','Southern','Eastern','Western'));
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS chk_reports_to_self;
ALTER TABLE accounts ADD CONSTRAINT chk_reports_to_self CHECK (reports_to_user_id IS NULL OR reports_to_user_id <> user_id);

CREATE TABLE IF NOT EXISTS staff_education (
  education_id bigserial PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  level varchar(20) NOT NULL CHECK (level IN ('certificate','a2','a1','bachelor','pg_diploma','masters','phd','professional')),
  field_of_study varchar(200) NOT NULL,
  institution varchar(200) NOT NULL,
  start_year smallint CHECK (start_year BETWEEN 1950 AND 2100),
  end_year smallint CHECK (end_year BETWEEN 1950 AND 2100),
  status varchar(10) NOT NULL DEFAULT 'completed' CHECK (status IN ('ongoing','completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_edu_years CHECK (end_year IS NULL OR start_year IS NULL OR end_year >= start_year)
);
CREATE INDEX IF NOT EXISTS idx_staff_education_user ON staff_education (user_id);

CREATE TABLE IF NOT EXISTS user_role_grants (
  grant_id bigserial PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  role_code varchar(5) NOT NULL REFERENCES roles(role_code) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  reason text NOT NULL,
  granted_by_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  revoked_at timestamptz,
  revoked_by_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_role_grant_window CHECK (expires_at IS NULL OR expires_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_role_grants_live ON user_role_grants (user_id) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS user_privileges (
  user_privilege_id bigserial PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  privilege_id bigint NOT NULL REFERENCES privileges(privilege_id) ON DELETE CASCADE,
  effect varchar(6) NOT NULL DEFAULT 'grant' CHECK (effect IN ('grant','revoke')),
  scope varchar(10) NOT NULL DEFAULT 'all' CHECK (scope IN ('own','department','province','all')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  reason text NOT NULL,
  granted_by_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  revoked_at timestamptz,
  revoked_by_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_user_priv_window CHECK (expires_at IS NULL OR expires_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_user_privileges_live ON user_privileges (user_id) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS access_changes (
  change_id bigserial PRIMARY KEY,
  user_id bigint REFERENCES accounts(user_id) ON DELETE CASCADE,
  role_code varchar(5),
  actor_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  action varchar(30) NOT NULL CHECK (action IN ('role_changed','role_granted','role_grant_revoked','privilege_granted','privilege_denied','privilege_grant_revoked','role_privilege_added','role_privilege_removed','menu_shown','menu_hidden')),
  privilege_name varchar(100),
  old_value varchar(200),
  new_value varchar(200),
  reason text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_access_changes_user ON access_changes (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_changes_role ON access_changes (role_code, created_at DESC) WHERE role_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS role_menus (
  role_code varchar(5) NOT NULL REFERENCES roles(role_code) ON DELETE CASCADE,
  menu_key varchar(60) NOT NULL,
  visible boolean NOT NULL,
  updated_by_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_code, menu_key)
);

CREATE TABLE IF NOT EXISTS card_templates (
  template_id bigserial PRIMARY KEY,
  name varchar(100) NOT NULL UNIQUE,
  layout jsonb NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_by_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_card_template_default ON card_templates ((true)) WHERE is_default;

CREATE TABLE IF NOT EXISTS employment_cards (
  card_id bigserial PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  card_number varchar(20) NOT NULL UNIQUE,
  template_id bigint REFERENCES card_templates(template_id) ON DELETE SET NULL,
  issued_on date NOT NULL DEFAULT current_date,
  expires_on date NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked','lost','replaced')),
  verify_token varchar(40) NOT NULL UNIQUE,
  issued_by_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  revoked_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_card_dates CHECK (expires_on > issued_on)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_one_active_card ON employment_cards (user_id) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS business_cards (
  user_id bigint PRIMARY KEY REFERENCES accounts(user_id) ON DELETE CASCADE,
  slug varchar(80) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  headline varchar(150),
  about text NOT NULL DEFAULT '',
  phone varchar(20),
  email citext,
  show_phone boolean NOT NULL DEFAULT true,
  show_email boolean NOT NULL DEFAULT true,
  whatsapp varchar(20),
  linkedin_url varchar(300),
  x_handle varchar(30),
  website_url varchar(300),
  theme varchar(10) NOT NULL DEFAULT 'green' CHECK (theme IN ('green','deep','orange','light')),
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  view_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS work_entries (
  entry_id bigserial PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  department_code varchar(5),
  entry_date date NOT NULL,
  entry_type varchar(20) NOT NULL CHECK (entry_type IN ('task','meeting','concept_note','field_visit','training','report','event','other')),
  title varchar(200) NOT NULL,
  details text NOT NULL DEFAULT '',
  outcome text NOT NULL DEFAULT '',
  status varchar(12) NOT NULL DEFAULT 'done' CHECK (status IN ('planned','in_progress','done','blocked')),
  hours numeric(5,2) CHECK (hours IS NULL OR (hours > 0 AND hours <= 24)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_work_entries_user_date ON work_entries (user_id, entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_work_entries_dept_date ON work_entries (department_code, entry_date DESC);

CREATE TABLE IF NOT EXISTS report_templates (
  template_id bigserial PRIMARY KEY,
  department_code varchar(5) REFERENCES departments(department_code) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  intro text NOT NULL DEFAULT '',
  sections jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  updated_by_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_report_template_name ON report_templates (coalesce(department_code, '*'), lower(name));

CREATE TABLE IF NOT EXISTS work_reports (
  report_id bigserial PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  department_code varchar(5),
  template_id bigint REFERENCES report_templates(template_id) ON DELETE SET NULL,
  period_type varchar(10) NOT NULL CHECK (period_type IN ('weekly','monthly','quarterly','yearly')),
  period_start date NOT NULL,
  period_end date NOT NULL,
  title varchar(200) NOT NULL,
  content jsonb NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','returned','approved')),
  submitted_at timestamptz,
  reviewer_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text,
  content_sha256 varchar(64),
  shared_to text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_report_period CHECK (period_end >= period_start),
  CONSTRAINT uq_work_report_period UNIQUE (user_id, period_type, period_start)
);
CREATE INDEX IF NOT EXISTS idx_work_reports_reviewer ON work_reports (reviewer_user_id, status);

CREATE TABLE IF NOT EXISTS security_notices (
  notice_id bigserial PRIMARY KEY,
  title varchar(200) NOT NULL,
  body text NOT NULL,
  severity varchar(10) NOT NULL DEFAULT 'info' CHECK (severity IN ('info','low','medium','high','critical')),
  status varchar(12) NOT NULL DEFAULT 'open' CHECK (status IN ('open','monitoring','resolved')),
  created_by_user_id bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['card_templates','business_cards','work_entries','report_templates','work_reports'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_timestamp_' || t) THEN
      EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at()', 'set_timestamp_' || t, t);
    END IF;
  END LOOP;
END $$;

INSERT INTO privileges (privilege_name, privilege_description, category, is_system_privilege) VALUES
  ('access_manage', 'Grant temporary roles and privileges, edit role menus, see access history', 'security', true),
  ('card_manage', 'Design employment card templates, issue and revoke employment cards', 'hr', false),
  ('report_review', 'Review and approve work reports of the department', 'reports', false),
  ('system_monitor', 'See server health, backups and security notices', 'security', true),
  ('story_manage', 'Create and publish success stories', 'content', false)
ON CONFLICT (privilege_name) DO NOTHING;

INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT r.role_code, p.privilege_id, now()
FROM (VALUES ('R01','access_manage'),('R01','card_manage'),('R01','report_review'),('R01','system_monitor'),('R01','story_manage'),
             ('R02','card_manage'),('R02','story_manage'),('R04','story_manage'),('R30','story_manage'),
             ('R06','report_review'),('R08','report_review'),('R10','report_review'),('R40','system_monitor')) AS v(role_code, priv)
JOIN roles r ON r.role_code = v.role_code
JOIN privileges p ON p.privilege_name = v.priv
WHERE NOT EXISTS (SELECT 1 FROM role_privileges rp WHERE rp.role_code = r.role_code AND rp.privilege_id = p.privilege_id);

INSERT INTO card_templates (name, layout, is_default)
SELECT 'PSF standard', '{"accent":"#1a7a3f","band":"#0e5128","highlight":"#ee7f24","photo_shape":"rounded","photo_size":46,"show_department":true,"show_staff_code":true,"show_qr":true,"show_blood_type":false,"show_emergency":true,"back_note":"This card is the property of the Private Sector Federation. If found, please return it to PSF, KK 34 Ave, Gikondo, Kigali or call +250 788 123 300.","validity_years":3}'::jsonb, true
WHERE NOT EXISTS (SELECT 1 FROM card_templates);

INSERT INTO report_templates (department_code, name, intro, sections)
SELECT NULL, 'Standard activity report', 'Summary of activities for the period.',
  '[{"key":"done","title":"Achievements","statuses":["done"],"types":[]},{"key":"progress","title":"Work in progress","statuses":["in_progress"],"types":[]},{"key":"meetings","title":"Meetings and events","statuses":["done","in_progress"],"types":["meeting","event","training"]},{"key":"blocked","title":"Challenges","statuses":["blocked"],"types":[]},{"key":"next","title":"Planned next","statuses":["planned"],"types":[]}]'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM report_templates WHERE department_code IS NULL);

COMMIT;
