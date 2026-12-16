-- 051 (GUIDE-031): a "Regional Manager" role, and who may read event feedback.
-- * R22 regional_manager: the same rights as District Manager (R20) for now, one level above it.
--   Accounts whose position is "Regional Manager …" and whose role is still District Manager move to R22.
-- * event_feedback_view: reading and handling event feedback (Dashboard → Event feedback). Super Admin always has it,
--   Regional Managers get it with their role; anyone else (e.g. Head of Provinces and Districts Coordination, PS33)
--   gets it from Security & system → Access control → (person) → Add privilege.
BEGIN;
INSERT INTO roles (role_code, role_name, role_description, hierarchy_level, is_system_role, is_active)
VALUES ('R22', 'regional_manager', 'Regional (province) manager: oversees the district offices of a province', 4, true, true)
ON CONFLICT (role_code) DO NOTHING;
UPDATE roles SET parent_role_code = 'R22' WHERE role_code = 'R20' AND parent_role_code IS NULL;

INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R22', privilege_id FROM role_privileges WHERE role_code = 'R20'
ON CONFLICT (role_code, privilege_id) DO NOTHING;

INSERT INTO privileges (privilege_name, privilege_description, category)
VALUES ('event_feedback_view', 'Read and handle the feedback people send from event pages (expos, NBF, GBF…)', 'content')
ON CONFLICT (privilege_name) DO NOTHING;
INSERT INTO role_privileges (role_code, privilege_id)
SELECT r, privilege_id FROM privileges, (VALUES ('R01'), ('R22')) v(r) WHERE privilege_name = 'event_feedback_view'
ON CONFLICT (role_code, privilege_id) DO NOTHING;

UPDATE accounts a SET role_code = 'R22', updated_at = now()
  FROM positions p
 WHERE p.position_code = a.position_code AND p.position_name ILIKE 'regional manager%' AND a.role_code = 'R20';
COMMIT;
