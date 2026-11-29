-- Reverts 043 (indexes only; the "None" department stays inactive).
CREATE INDEX IF NOT EXISTS idx_accounts_email ON accounts (email);
CREATE INDEX IF NOT EXISTS idx_accounts_username ON accounts (username);
CREATE INDEX IF NOT EXISTS idx_accounts_info_nid ON accounts_info (nid_number);
CREATE INDEX IF NOT EXISTS idx_role_privileges_role ON role_privileges (role_code);
CREATE INDEX IF NOT EXISTS idx_photos_user_active ON profile_photos (user_id) WHERE is_active = true;
