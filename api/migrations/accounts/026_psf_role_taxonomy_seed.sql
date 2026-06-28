-- ============================================================
-- 026_psf_role_taxonomy_seed.sql  (idempotent)
--
-- Seeds PSF-specific roles with their default privilege bindings.
-- All inserts use ON CONFLICT DO UPDATE so re-running is safe and
-- updates names/descriptions/hierarchy/system-flag for existing rows
-- without deleting privilege bindings.
--
-- Role taxonomy (Shifted +1 to satisfy CHECK hierarchy_level >= 1):
--   R01 super_admin            level 1  (existing, system)
--   R10 ceo_office             level 2  CEO Office staff
--   R02 admin_limited          level 3  (existing — IT admin, limited)
--   R11 chamber_president      level 4  Industry chamber leadership
--   R12 chamber_secretary      level 4  Industry chamber secretary
--   R20 district_manager       level 5  District office head
--   R03 editor                 level 6  (existing, content publisher)
--   R30 communications_officer level 6  Full content + announcements + SMS
--   R31 events_coordinator     level 6  Event management
--   R32 trade_mission_officer  level 6  Trade mission coordination
--   R33 advocacy_officer       level 6  Policy advocacy
--   R34 trainings_officer      level 6  Capacity building & trainings program
--   R35 health_scheme_officer  level 6  Health insurance program
--   R36 membership_officer     level 6  Member registration & renewals
--   R37 finance_officer        level 6  Finance / accounting (audit_view only)
--   R21 district_officer       level 6  Works under district manager
--   R13 chamber_member         level 7  Regular chamber members
--   R40 it_support             level 7  Technical support
--   R09 staff                  level 8  (existing, generic staff)
--   R99 viewer                 level 10 Read-only access
-- ============================================================

BEGIN;

-- ============================================================
-- A. Upsert each role with hierarchy + system flag
-- ============================================================

INSERT INTO roles (role_code, role_name, role_description, hierarchy_level, is_system_role, created_at, updated_at)
VALUES
    ('R01', 'super_admin',           'Super administrator with all privileges',                          1, TRUE,  NOW(), NOW()),
    ('R10', 'ceo_office',            'CEO Office staff — executive oversight',                           2, TRUE,  NOW(), NOW()),
    ('R02', 'admin_limited',         'IT / system administrator (no role management)',                    3, TRUE,  NOW(), NOW()),
    ('R11', 'chamber_president',     'Industry chamber president — writes about their chamber',          4, TRUE,  NOW(), NOW()),
    ('R12', 'chamber_secretary',     'Industry chamber secretary — supports president, drafts content',  4, TRUE,  NOW(), NOW()),
    ('R20', 'district_manager',      'District office manager — regional content & events',              5, TRUE,  NOW(), NOW()),
    ('R03', 'editor',                'Content editor — create, edit, publish articles & banners',        6, TRUE,  NOW(), NOW()),
    ('R30', 'communications_officer','Communications & Marketing — full content / SMS / announcements',  6, TRUE,  NOW(), NOW()),
    ('R31', 'events_coordinator',    'Manages exhibitions, expos, and events',                           6, TRUE,  NOW(), NOW()),
    ('R32', 'trade_mission_officer', 'Trade mission program coordination',                               6, TRUE,  NOW(), NOW()),
    ('R33', 'advocacy_officer',      'Policy advocacy & private-sector dialogue',                        6, TRUE,  NOW(), NOW()),
    ('R34', 'trainings_officer',     'Capacity building & trainings program',                            6, TRUE,  NOW(), NOW()),
    ('R35', 'health_scheme_officer', 'Members'' health insurance program officer',                        6, TRUE,  NOW(), NOW()),
    ('R36', 'membership_officer',    'Member registration, renewals, retention',                         6, TRUE,  NOW(), NOW()),
    ('R37', 'finance_officer',       'Finance / accounting (audit_view only, no content edit)',          6, TRUE,  NOW(), NOW()),
    ('R21', 'district_officer',      'District office support staff',                                    6, TRUE,  NOW(), NOW()),
    ('R13', 'chamber_member',        'Regular industry chamber member (read-only most content)',         7, TRUE,  NOW(), NOW()),
    ('R40', 'it_support',            'Technical support — audit access, no content edit',                7, TRUE,  NOW(), NOW()),
    ('R09', 'staff',                 'Generic PSF staff account',                                        8, TRUE,  NOW(), NOW()),
    ('R99', 'viewer',                'Read-only viewer (analysts, observers)',                           10, TRUE, NOW(), NOW())
ON CONFLICT (role_code) DO UPDATE
   SET role_name        = EXCLUDED.role_name,
       role_description = EXCLUDED.role_description,
       hierarchy_level  = EXCLUDED.hierarchy_level,
       is_system_role   = EXCLUDED.is_system_role,
       updated_at       = NOW();


-- ============================================================
-- B. Privilege grants per role
--
-- Uses NOT EXISTS guard for idempotency since role_privileges
-- has rp_id as sole PK (no composite uniqueness on role+privilege).
-- ============================================================

-- R01 super_admin → ALL privileges
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R01', p.privilege_id, NOW()
  FROM privileges p
 WHERE NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R01' AND rp.privilege_id = p.privilege_id
   );

-- R10 ceo_office → audit_view + inbox_manage + announcement_manage (read-heavy)
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R10', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('audit_view', 'inbox_manage', 'announcement_manage')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R10' AND rp.privilege_id = p.privilege_id
   );

-- R02 admin_limited → post_* + event_manage + inbox_manage + audit_view (NO role_manage)
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R02', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','post_edit','post_publish','post_delete',
                             'event_manage','inbox_manage','audit_view','user_manage')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R02' AND rp.privilege_id = p.privilege_id
   );

-- R11 chamber_president → post_create + post_edit + post_publish + event_manage + announcement_manage
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R11', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','post_edit','post_publish',
                             'event_manage','announcement_manage')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R11' AND rp.privilege_id = p.privilege_id
   );

-- R12 chamber_secretary → post_create + post_edit (drafts, no publish)
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R12', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','post_edit')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R12' AND rp.privilege_id = p.privilege_id
   );

-- R20 district_manager → post_create + post_edit + post_publish + event_manage + inbox_manage
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R20', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','post_edit','post_publish',
                             'event_manage','inbox_manage')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R20' AND rp.privilege_id = p.privilege_id
   );

-- R03 editor → post_create + post_edit + post_publish + announcement_manage
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R03', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','post_edit','post_publish','announcement_manage')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R03' AND rp.privilege_id = p.privilege_id
   );

-- R30 communications_officer → FULL content + sms_send + announcement_manage + inbox_manage
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R30', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','post_edit','post_publish','post_delete',
                             'event_manage','announcement_manage','sms_send','inbox_manage')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R30' AND rp.privilege_id = p.privilege_id
   );

-- R31 events_coordinator → event_manage + post_create + post_edit + post_publish
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R31', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('event_manage','post_create','post_edit','post_publish')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R31' AND rp.privilege_id = p.privilege_id
   );

-- R32 trade_mission_officer → post_create + post_edit + sms_send + inbox_manage
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R32', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','post_edit','sms_send','inbox_manage')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R32' AND rp.privilege_id = p.privilege_id
   );

-- R33 advocacy_officer → post_create + post_edit + post_publish
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R33', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','post_edit','post_publish')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R33' AND rp.privilege_id = p.privilege_id
   );

-- R34 trainings_officer → event_manage + post_create + post_edit + sms_send
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R34', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('event_manage','post_create','post_edit','sms_send')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R34' AND rp.privilege_id = p.privilege_id
   );

-- R35 health_scheme_officer → post_create + sms_send + inbox_manage
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R35', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','sms_send','inbox_manage')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R35' AND rp.privilege_id = p.privilege_id
   );

-- R36 membership_officer → post_create + sms_send + inbox_manage + announcement_manage
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R36', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','sms_send','inbox_manage','announcement_manage')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R36' AND rp.privilege_id = p.privilege_id
   );

-- R37 finance_officer → audit_view only (oversight, no content)
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R37', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('audit_view')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R37' AND rp.privilege_id = p.privilege_id
   );

-- R21 district_officer → post_create + post_edit
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R21', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create','post_edit')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R21' AND rp.privilege_id = p.privilege_id
   );

-- R13 chamber_member → (no privileges, just login + read public pages)
-- intentionally no INSERT

-- R40 it_support → audit_view (system visibility, no content edit)
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R40', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('audit_view')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R40' AND rp.privilege_id = p.privilege_id
   );

-- R09 staff → post_create (can draft posts, no publish)
INSERT INTO role_privileges (role_code, privilege_id, granted_at)
SELECT 'R09', p.privilege_id, NOW()
  FROM privileges p
 WHERE p.privilege_name IN ('post_create')
   AND NOT EXISTS (
       SELECT 1 FROM role_privileges rp
        WHERE rp.role_code = 'R09' AND rp.privilege_id = p.privilege_id
   );

-- R99 viewer → (no privileges, just login + read public)
-- intentionally no INSERT


-- ============================================================
-- C. Optional parent_role_code wiring (role inheritance hint)
-- ============================================================

UPDATE roles SET parent_role_code = 'R20' WHERE role_code = 'R21' AND parent_role_code IS NULL;
UPDATE roles SET parent_role_code = 'R11' WHERE role_code = 'R12' AND parent_role_code IS NULL;
UPDATE roles SET parent_role_code = 'R11' WHERE role_code = 'R13' AND parent_role_code IS NULL;

COMMIT;
