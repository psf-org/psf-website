BEGIN;

-- ---------------------------------------------------------------
-- BOARD positions. hierarchy_level = ROW WITHIN THE BOARD tier.
--   1 Chairperson | 2 Vice Chairs | 3 Cluster Chairs
--   4 Experts / Members | 5 Secretary (hidden unless toggled public)
-- ---------------------------------------------------------------
INSERT INTO positions
  (position_code, position_name, position_acronym, position_status, hierarchy_level, display_order, created_at, updated_at)
VALUES
  ('BD01', 'Chairperson',                          'CHAIR', 'Active', 1, 1, NOW(), NOW()),
  ('BD02', 'Vice Chairperson I',                   'VC1',   'Active', 2, 1, NOW(), NOW()),
  ('BD03', 'Vice Chairperson II',                  'VC2',   'Active', 2, 2, NOW(), NOW()),
  ('BD04', 'Chairperson, Agriculture Cluster',     'CH-AGR','Active', 3, 1, NOW(), NOW()),
  ('BD05', 'Chairperson, Trade Cluster',           'CH-TRD','Active', 3, 2, NOW(), NOW()),
  ('BD06', 'Chairperson, Industry Cluster',        'CH-IND','Active', 3, 3, NOW(), NOW()),
  ('BD07', 'Chairperson, Service Cluster',         'CH-SRV','Active', 3, 4, NOW(), NOW()),
  ('BD08', 'Chairperson, Specialized Cluster',     'CH-SPC','Active', 3, 5, NOW(), NOW()),
  ('BD09', 'Board Expert',                         'BEXP',  'Active', 4, 1, NOW(), NOW()),
  ('BD10', 'Board Member',                         'BMEM',  'Active', 4, 2, NOW(), NOW()),
  ('BD11', 'Secretary to the Board',               'BSEC',  'Active', 5, 1, NOW(), NOW())
ON CONFLICT (position_code) DO UPDATE SET
  position_name   = EXCLUDED.position_name,
  position_status = 'Active',
  hierarchy_level = EXCLUDED.hierarchy_level,
  display_order   = EXCLUDED.display_order,
  updated_at      = NOW();

-- ---------------------------------------------------------------
-- MANAGEMENT rows. hierarchy_level = ROW WITHIN THE MANAGEMENT tier.
--   1 CEO | 2 COO, CAO | 3 Directors
-- PS01/PS02/PS03 already exist — only their ordering is set here.
-- ---------------------------------------------------------------
UPDATE positions SET hierarchy_level = 1, display_order = 1, updated_at = NOW() WHERE position_code = 'PS01'; -- CEO
UPDATE positions SET hierarchy_level = 2, display_order = 1, updated_at = NOW() WHERE position_code = 'PS03'; -- COO
UPDATE positions SET hierarchy_level = 2, display_order = 2, updated_at = NOW() WHERE position_code = 'PS02'; -- CAO

INSERT INTO positions
  (position_code, position_name, position_acronym, position_status, hierarchy_level, display_order, created_at, updated_at)
VALUES
  ('DR01', 'Director of Human Resources', 'DHR', 'Active', 3, 1, NOW(), NOW()),
  ('DR02', 'Director of Finance',         'DFIN','Active', 3, 2, NOW(), NOW()),
  ('DR03', 'Director of Operations',      'DOPS','Active', 3, 3, NOW(), NOW()),
  ('DR04', 'Director of Advocacy',        'DADV','Active', 3, 4, NOW(), NOW()),
  ('DR05', 'Director of Audit',           'DAUD','Active', 3, 5, NOW(), NOW())
ON CONFLICT (position_code) DO UPDATE SET
  position_name   = EXCLUDED.position_name,
  position_status = 'Active',
  hierarchy_level = EXCLUDED.hierarchy_level,
  display_order   = EXCLUDED.display_order,
  updated_at      = NOW();

-- Optional: a department to park Board members in (they aren't staff of a department)
INSERT INTO departments
  (department_code, department_name, department_acronym, is_active, display_order, created_at, updated_at)
VALUES
  ('DP08', 'BOARD', 'BRD', true, 99, NOW(), NOW())
ON CONFLICT (department_code) DO NOTHING;

COMMIT;
