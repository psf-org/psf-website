-- 046_ai_knowledge_privilege.sql (psf_accounts)
-- Who may write answers for the assistant and update its memory: super admin automatically; cluster heads and
-- communications staff get it in Security & system → Access control. Staff who answer visitor questions
-- (inbox_manage) keep doing so as before.
BEGIN;
INSERT INTO privileges (privilege_name, privilege_description, category)
VALUES ('ai_knowledge_manage', 'Write answers for the PSF assistant (for a cluster or for all) and update its memory', 'content')
ON CONFLICT (privilege_name) DO NOTHING;
INSERT INTO role_privileges (role_code, privilege_id)
SELECT 'R01', privilege_id FROM privileges WHERE privilege_name = 'ai_knowledge_manage'
ON CONFLICT (role_code, privilege_id) DO NOTHING;
COMMIT;
