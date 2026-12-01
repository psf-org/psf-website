BEGIN;
DELETE FROM user_privileges WHERE privilege_id = (SELECT privilege_id FROM privileges WHERE privilege_name = 'ai_knowledge_manage');
DELETE FROM role_privileges WHERE privilege_id = (SELECT privilege_id FROM privileges WHERE privilege_name = 'ai_knowledge_manage');
DELETE FROM privileges WHERE privilege_name = 'ai_knowledge_manage';
COMMIT;
