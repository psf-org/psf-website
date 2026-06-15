INSERT INTO departments (department_code, department_name, department_acronym, department_description, display_order) VALUES
('DP01', 'CEO''s Office', 'COF', 'Office of the Chief Executive Officer', 1),
('DP02', 'Advocacy', 'ADV', 'Advocacy and Policy Department', 2),
('DP03', 'Operations', 'OPS', 'Operations Department', 3),
('DP04', 'Imanzi Business Institute', 'IBI', 'Business institute under PSF', 4),
('DP05', 'Business Research Centre', 'BRC', 'Research arm of PSF', 5),
('DP07', 'Information Technology', 'IT', 'IT, software, digitalization', 7),
('DP06', 'None', 'NON', 'Unassigned department', 99);


INSERT INTO roles (role_code, role_name, role_description, hierarchy_level, is_system_role) VALUES
('R01', 'super_admin', 'Full control over all aspects of the system, including user management, settings, and database access', 1, TRUE),
('R02', 'admin_limited', 'Manages core functions, user accounts, and configurations within defined boundaries', 2, TRUE),
('R03', 'content_manager', 'Manages and publishes website content, including articles, pages, and media', 3, FALSE),
('R04', 'content_editor', 'Reviews, edits, and approves content submissions', 4, FALSE),
('R05', 'finance_manager', 'Manages financial tasks and reports', 3, FALSE),
('R06', 'executive_level', 'All chiefs including CEO, CAO, and COO', 2, FALSE),
('R07', 'board_member', 'PSF Board member', 2, FALSE),
('R08', 'senior_manager', 'Senior management team member', 3, FALSE),
('R09', 'staff_member', 'PSF staff member', 5, FALSE),
('R10', 'province_level', 'Provincial-level managers and chairpersons', 4, FALSE),
('R11', 'psf_user', 'PSF user including District Managers', 5, FALSE),
('R12', 'external_user', 'External user or guest with limited access', 9, FALSE);


INSERT INTO privileges (privilege_name, privilege_description, category, is_system_privilege) VALUES
('position_manage', 'Create, edit, delete position records', 'admin', TRUE),
('role_manage', 'Create, edit, delete roles', 'admin', TRUE),
('privilege_assign', 'Assign privileges to roles', 'admin', TRUE),
('user_create', 'Create new user accounts', 'user', TRUE),
('user_edit', 'Modify existing user accounts', 'user', TRUE),
('user_manage', 'Activate and deactivate user accounts', 'user', TRUE),
('board_doc_access', 'Access board documents', 'documents', FALSE),
('hr_access', 'Human resources access', 'hr', FALSE),
('post_create', 'Create posts and media items (gallery, carousel, etc.)', 'content', FALSE),
('post_edit', 'Edit existing posts and media items', 'content', FALSE),
('post_delete', 'Delete posts and media items', 'content', FALSE),
('document_manage', 'Create, edit, delete PSF shared documents and publications', 'documents', FALSE),
('membership_admin', 'Super user for all membership activities', 'membership', FALSE),
('membership_editor', 'Assistant staff for membership activities', 'membership', FALSE),
('service_manage', 'View and modify all services', 'services', FALSE),
('event_manage', 'Create, view, update, delete events', 'events', FALSE),
('report_generate', 'Generate reports from data', 'reports', FALSE),
('api_access_grant', 'Provide access to API endpoints', 'api', TRUE),
('api_access_get', 'Use specific API endpoints', 'api', FALSE),
('security_audit', 'Read security-related data', 'security', TRUE),
('log_view', 'View system logs', 'security', TRUE);


INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R01', privilege_id FROM privileges;

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R02', privilege_id FROM privileges
WHERE privilege_name IN ('user_create','user_edit','user_manage','post_create','post_edit','post_delete','document_manage','service_manage','event_manage','report_generate','api_access_get','log_view');

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R03', privilege_id FROM privileges
WHERE privilege_name IN ('post_create','post_edit','post_delete','document_manage','event_manage','service_manage');

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R04', privilege_id FROM privileges
WHERE privilege_name IN ('post_create','post_edit','document_manage');

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R05', privilege_id FROM privileges
WHERE privilege_name IN ('report_generate','api_access_get','document_manage');

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R06', privilege_id FROM privileges
WHERE privilege_name IN ('board_doc_access','hr_access','report_generate','api_access_get','log_view');

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R07', privilege_id FROM privileges
WHERE privilege_name IN ('board_doc_access','report_generate');

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R08', privilege_id FROM privileges
WHERE privilege_name IN ('hr_access','report_generate','event_manage');


INSERT INTO positions (position_code, position_name, position_acronym, default_department_code, default_role_code, hierarchy_level, display_order) VALUES
('PS01', 'Chief Executive Officer', 'CEO', 'DP01', 'R06', 1, 1),
('PS02', 'Chief Administrative Officer', 'CAO', 'DP01', 'R06', 2, 2),
('PS03', 'Chief Operating Officer', 'COO', 'DP01', 'R06', 2, 3),
('PS04', 'Executive Advisor to the CEO', '', 'DP01', 'R08', 3, 4),
('PS05', 'Executive Director of BRC/PSF', '', 'DP05', 'R08', 3, 5),
('PS06', 'Executive Director of IBI/PSF', '', 'DP04', 'R08', 3, 6),
('PS07', 'Acting Director of Finance', '', 'DP03', 'R05', 3, 7),
('PS08', 'Director of Finance', '', 'DP03', 'R05', 3, 8),
('PS09', 'Director of Human Resources', '', 'DP03', 'R08', 3, 9),
('PS10', 'Director of Internal Audit', '', 'DP03', 'R08', 3, 10),
('PS11', 'Director of Operations', '', 'DP03', 'R08', 3, 11),
('PS12', 'Director of Policy Analysis', '', 'DP02', 'R08', 3, 12),
('PS13', 'Director of SPIU', '', 'DP03', 'R08', 3, 13),
('PS15', 'Director of Trade and Business Development', '', 'DP02', 'R08', 3, 15),
('PS17', 'Accountant', '', 'DP03', 'R09', 5, 17),
('PS18', 'Finance Officer', '', 'DP03', 'R09', 5, 18),
('PS19', 'Legal Advisor', '', 'DP01', 'R09', 4, 19),
('PS20', 'Head of Agriculture and Livestock Cluster', '', 'DP02', 'R08', 4, 20),
('PS21', 'Head of Central Secretariat', '', 'DP03', 'R08', 4, 21),
('PS22', 'Head of Communications and Marketing', '', 'DP02', 'R08', 4, 22),
('PS23', 'Head of Employment and Labor Relations', '', 'DP02', 'R08', 4, 23),
('PS24', 'Head of Expo Secretariat', '', 'DP03', 'R08', 4, 24),
('PS25', 'Head of Industry Cluster', '', 'DP02', 'R08', 4, 25),
('PS27', 'Head of Institutional Relations', '', 'DP02', 'R08', 4, 27),
('PS28', 'Head of Logistics and Internal Services', '', 'DP03', 'R08', 4, 28),
('PS29', 'Head of Membership and Golden Circle Coordination', '', 'DP03', 'R08', 4, 29),
('PS30', 'Head of Monitoring and Evaluation', 'M&E', 'DP03', 'R08', 4, 30),
('PS31', 'Head of PPD', 'PPD', 'DP02', 'R08', 4, 31),
('PS32', 'Head of Procurement', '', 'DP03', 'R08', 4, 32),
('PS33', 'Head of Provinces and Districts Coordination', '', 'DP03', 'R08', 4, 33),
('PS34', 'Head of Quality Research Assurance', '', 'DP05', 'R08', 4, 34),
('PS35', 'Head of Research Analysis', '', 'DP05', 'R08', 4, 35),
('PS40', 'Provincial Coordinator @Kigali', '', 'DP03', 'R10', 5, 40),
('PS41', 'Provincial Coordinator @Eastern', '', 'DP03', 'R10', 5, 41),
('PS42', 'Provincial Coordinator @Northern', '', 'DP03', 'R10', 5, 42),
('PS43', 'Provincial Coordinator @Southern', '', 'DP03', 'R10', 5, 43),
('PS44', 'Provincial Coordinator @Western', '', 'DP03', 'R10', 5, 44),
('PS70', 'District Manager @Bugesera', 'DM', 'DP03', 'R11', 6, 70),
('PS71', 'District Manager @Burera', 'DM', 'DP03', 'R11', 6, 71),
('PS72', 'District Manager @Gakenke', 'DM', 'DP03', 'R11', 6, 72),
('PS73', 'District Manager @Gasabo', 'DM', 'DP03', 'R11', 6, 73),
('PS74', 'District Manager @Gatsibo', 'DM', 'DP03', 'R11', 6, 74),
('PS75', 'District Manager @Gicumbi', 'DM', 'DP03', 'R11', 6, 75),
('PS76', 'District Manager @Gisagara', 'DM', 'DP03', 'R11', 6, 76),
('PS77', 'District Manager @Huye', 'DM', 'DP03', 'R11', 6, 77),
('PS78', 'District Manager @Kamonyi', 'DM', 'DP03', 'R11', 6, 78),
('PS79', 'District Manager @Karongi', 'DM', 'DP03', 'R11', 6, 79),
('PS80', 'District Manager @Kayonza', 'DM', 'DP03', 'R11', 6, 80),
('PS81', 'District Manager @Kicukiro', 'DM', 'DP03', 'R11', 6, 81),
('PS82', 'District Manager @Kirehe', 'DM', 'DP03', 'R11', 6, 82),
('PS83', 'District Manager @Muhanga', 'DM', 'DP03', 'R11', 6, 83),
('PS84', 'District Manager @Musanze', 'DM', 'DP03', 'R11', 6, 84),
('PS85', 'District Manager @Ngoma', 'DM', 'DP03', 'R11', 6, 85),
('PS86', 'District Manager @Ngororero', 'DM', 'DP03', 'R11', 6, 86),
('PS87', 'District Manager @Nyabihu', 'DM', 'DP03', 'R11', 6, 87),
('PS88', 'District Manager @Nyagatare', 'DM', 'DP03', 'R11', 6, 88),
('PS89', 'District Manager @Nyamagabe', 'DM', 'DP03', 'R11', 6, 89),
('PS90', 'District Manager @Nyamasheke', 'DM', 'DP03', 'R11', 6, 90),
('PS91', 'District Manager @Nyanza', 'DM', 'DP03', 'R11', 6, 91),
('PS92', 'District Manager @Nyarugenge', 'DM', 'DP03', 'R11', 6, 92),
('PS93', 'District Manager @Nyaruguru', 'DM', 'DP03', 'R11', 6, 93),
('PS94', 'District Manager @Rubavu', 'DM', 'DP03', 'R11', 6, 94),
('PS95', 'District Manager @Ruhango', 'DM', 'DP03', 'R11', 6, 95),
('PS96', 'District Manager @Rulindo', 'DM', 'DP03', 'R11', 6, 96),
('PS97', 'District Manager @Rusizi', 'DM', 'DP03', 'R11', 6, 97),
('PS98', 'District Manager @Rutsiro', 'DM', 'DP03', 'R11', 6, 98),
('PS99', 'District Manager @Rwamagana', 'DM', 'DP03', 'R11', 6, 99),
('PS100', 'Head of Software Development', 'HSD', 'DP07', 'R02', 4, 100),
('PS101', 'Head of Digitalization', 'HDG', 'DP07', 'R02', 4, 101),
('PS102', 'Head of Information Technology', 'HIT', 'DP07', 'R02', 4, 102);


INSERT INTO clusters (cluster_name, cluster_slug, cluster_description, display_order) VALUES
('Agriculture', 'agriculture', 'Companies working in agriculture and livestock, with focus on sustainable farming and food production', 1),
('Industry', 'industry', 'Industrial and manufacturing sector', 2),
('Service', 'service', 'Services sector including finance, healthcare, and technology', 3),
('Trade', 'trade', 'Trade and commerce sector', 4),
('Specialized', 'specialized', 'Specialized clusters and emerging sectors', 5);
