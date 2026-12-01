BEGIN;
DELETE FROM user_privileges WHERE privilege_id = (SELECT privilege_id FROM privileges WHERE privilege_name = 'hr_insights');
DELETE FROM role_privileges WHERE privilege_id = (SELECT privilege_id FROM privileges WHERE privilege_name = 'hr_insights');
DELETE FROM privileges WHERE privilege_name = 'hr_insights';
COMMIT;
