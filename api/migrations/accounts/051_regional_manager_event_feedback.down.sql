BEGIN;
UPDATE accounts SET role_code = 'R20', updated_at = now() WHERE role_code = 'R22';
UPDATE roles SET parent_role_code = NULL WHERE role_code = 'R20' AND parent_role_code = 'R22';
DELETE FROM role_privileges WHERE role_code = 'R22'
   OR privilege_id = (SELECT privilege_id FROM privileges WHERE privilege_name = 'event_feedback_view');
DELETE FROM user_privileges WHERE privilege_id = (SELECT privilege_id FROM privileges WHERE privilege_name = 'event_feedback_view');
DELETE FROM privileges WHERE privilege_name = 'event_feedback_view';
DELETE FROM roles WHERE role_code = 'R22';
COMMIT;
