-- 048_menu_rollout.sql (psf_accounts)
-- GUIDE-023: the super admin opens dashboard pages to staff one by one ("Menu rollout" page), instead of editing
-- PREVIEW_MENU_ITEMS in api/.env. A row here overrides the .env default for that page:
--   is_open = true   everyone with the privilege sees it
--   is_open = false  only super admins and the usernames in testers see it ("This page is not open yet" for others)
BEGIN;
CREATE TABLE IF NOT EXISTS menu_rollout (
    menu_key            varchar(60) PRIMARY KEY,
    is_open             boolean NOT NULL,
    testers             text[] NOT NULL DEFAULT '{}',
    note                varchar(300),
    updated_by_user_id  bigint REFERENCES accounts(user_id) ON DELETE SET NULL,
    updated_at          timestamptz NOT NULL DEFAULT now()
);
COMMIT;
