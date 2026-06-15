CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;


CREATE TABLE departments (
    department_code VARCHAR(5) PRIMARY KEY,
    department_name VARCHAR(200) NOT NULL UNIQUE,
    department_acronym VARCHAR(10) NOT NULL,
    department_description TEXT NOT NULL DEFAULT '',
    parent_department_code VARCHAR(5) REFERENCES departments(department_code) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_departments_active ON departments(is_active);
CREATE INDEX idx_departments_parent ON departments(parent_department_code);


CREATE TABLE roles (
    role_code VARCHAR(5) PRIMARY KEY,
    role_name VARCHAR(100) NOT NULL UNIQUE,
    role_description TEXT NOT NULL DEFAULT '',
    hierarchy_level INT NOT NULL DEFAULT 5,
    is_system_role BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_role_hierarchy CHECK (hierarchy_level BETWEEN 1 AND 10)
);
CREATE INDEX idx_roles_hierarchy ON roles(hierarchy_level);


CREATE TABLE privileges (
    privilege_id BIGSERIAL PRIMARY KEY,
    privilege_name VARCHAR(100) NOT NULL UNIQUE,
    privilege_description TEXT NOT NULL DEFAULT '',
    category VARCHAR(50) NOT NULL DEFAULT 'general',
    is_system_privilege BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_privileges_category ON privileges(category);


CREATE TABLE role_privileges (
    rp_id BIGSERIAL PRIMARY KEY,
    role_code VARCHAR(5) NOT NULL REFERENCES roles(role_code) ON DELETE CASCADE,
    privilege_id BIGINT NOT NULL REFERENCES privileges(privilege_id) ON DELETE CASCADE,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    granted_by_user_id BIGINT,
    UNIQUE (role_code, privilege_id)
);
CREATE INDEX idx_role_privileges_role ON role_privileges(role_code);
CREATE INDEX idx_role_privileges_privilege ON role_privileges(privilege_id);


CREATE TABLE positions (
    position_code VARCHAR(6) PRIMARY KEY,
    position_name VARCHAR(200) NOT NULL,
    position_acronym VARCHAR(10) NOT NULL DEFAULT '',
    position_description TEXT NOT NULL DEFAULT '',
    position_status VARCHAR(20) NOT NULL DEFAULT 'Active',
    default_department_code VARCHAR(5) REFERENCES departments(department_code) ON DELETE SET NULL,
    default_role_code VARCHAR(5) REFERENCES roles(role_code) ON DELETE SET NULL,
    hierarchy_level INT NOT NULL DEFAULT 5,
    display_order INT NOT NULL DEFAULT 0,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_position_status CHECK (position_status IN ('Active','Inactive','Vacant','Deprecated')),
    CONSTRAINT chk_position_hierarchy CHECK (hierarchy_level BETWEEN 1 AND 10)
);
CREATE INDEX idx_positions_department ON positions(default_department_code);
CREATE INDEX idx_positions_status ON positions(position_status);
CREATE INDEX idx_positions_hierarchy ON positions(hierarchy_level);


CREATE TABLE clusters (
    cluster_id BIGSERIAL PRIMARY KEY,
    cluster_name VARCHAR(200) NOT NULL UNIQUE,
    cluster_slug VARCHAR(50) NOT NULL UNIQUE,
    cluster_description TEXT NOT NULL DEFAULT '',
    cluster_leader_user_id BIGINT,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_clusters_active ON clusters(is_active);


CREATE TABLE accounts (
    user_id BIGSERIAL PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    firstname VARCHAR(150) NOT NULL,
    lastname VARCHAR(150) NOT NULL,
    full_name VARCHAR(301) GENERATED ALWAYS AS (firstname || ' ' || lastname) STORED,
    gender VARCHAR(15) NOT NULL DEFAULT 'unspecified',
    telephone VARCHAR(20) NOT NULL,
    email CITEXT NOT NULL UNIQUE,
    email_verified_at TIMESTAMPTZ,
    position_code VARCHAR(6) REFERENCES positions(position_code) ON DELETE SET NULL,
    role_code VARCHAR(5) NOT NULL REFERENCES roles(role_code) ON DELETE RESTRICT,
    department_code VARCHAR(5) REFERENCES departments(department_code) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    password_hash VARCHAR(255) NOT NULL,
    password_changed_at TIMESTAMPTZ,
    must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
    biography TEXT NOT NULL DEFAULT '',
    profile_photo_path VARCHAR(500),
    join_date DATE,
    is_public_visible BOOLEAN NOT NULL DEFAULT FALSE,
    ai_indexable BOOLEAN NOT NULL DEFAULT FALSE,
    preferred_locale VARCHAR(5) NOT NULL DEFAULT 'en',
    last_login_at TIMESTAMPTZ,
    last_login_ip INET,
    failed_login_count INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    deactivated_at TIMESTAMPTZ,
    deactivated_by_user_id BIGINT REFERENCES accounts(user_id) ON DELETE SET NULL,
    deactivation_reason TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_gender CHECK (gender IN ('male','female','unspecified')),
    CONSTRAINT chk_status CHECK (status IN ('pending','active','inactive','suspended','archived')),
    CONSTRAINT chk_locale CHECK (preferred_locale IN ('en','rw','fr')),
    CONSTRAINT chk_telephone CHECK (telephone ~ '^\+?[0-9]{9,15}$')
);
CREATE INDEX idx_accounts_email ON accounts(email);
CREATE INDEX idx_accounts_username ON accounts(username);
CREATE INDEX idx_accounts_status ON accounts(status);
CREATE INDEX idx_accounts_department ON accounts(department_code);
CREATE INDEX idx_accounts_position ON accounts(position_code);
CREATE INDEX idx_accounts_role ON accounts(role_code);
CREATE INDEX idx_accounts_public ON accounts(is_public_visible) WHERE is_public_visible = TRUE;
CREATE INDEX idx_accounts_metadata ON accounts USING GIN (metadata);
CREATE INDEX idx_accounts_locked ON accounts(locked_until) WHERE locked_until IS NOT NULL;


ALTER TABLE clusters ADD CONSTRAINT fk_clusters_leader
    FOREIGN KEY (cluster_leader_user_id) REFERENCES accounts(user_id) ON DELETE SET NULL;

ALTER TABLE role_privileges ADD CONSTRAINT fk_role_privileges_grantor
    FOREIGN KEY (granted_by_user_id) REFERENCES accounts(user_id) ON DELETE SET NULL;


CREATE TABLE accounts_info (
    info_id BIGSERIAL PRIMARY KEY,
    account_id BIGINT NOT NULL UNIQUE REFERENCES accounts(user_id) ON DELETE CASCADE,
    private_email CITEXT,
    phone_line2 VARCHAR(20),
    birthday DATE,
    nid_number VARCHAR(16) UNIQUE,
    passport_number VARCHAR(20),
    nationality VARCHAR(50) NOT NULL DEFAULT 'Rwandan',
    marital_status VARCHAR(20),
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    city VARCHAR(100),
    province VARCHAR(50),
    country VARCHAR(50) NOT NULL DEFAULT 'Rwanda',
    emergency_contact_name VARCHAR(200),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relationship VARCHAR(50),
    blood_type VARCHAR(5),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_marital CHECK (marital_status IS NULL OR marital_status IN ('single','married','divorced','widowed','prefer_not_say')),
    CONSTRAINT chk_blood CHECK (blood_type IS NULL OR blood_type IN ('A+','A-','B+','B-','AB+','AB-','O+','O-'))
);
CREATE INDEX idx_accounts_info_nid ON accounts_info(nid_number);


CREATE TABLE sessions (
    session_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(255) NOT NULL UNIQUE,
    device_label VARCHAR(255),
    user_agent TEXT,
    ip_address INET,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    revoked_reason VARCHAR(100),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);
CREATE INDEX idx_sessions_active ON sessions(user_id, expires_at) WHERE revoked_at IS NULL;


CREATE TABLE otp_codes (
    otp_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    purpose VARCHAR(30) NOT NULL,
    code_hash VARCHAR(255) NOT NULL,
    delivery_channel VARCHAR(20) NOT NULL DEFAULT 'sms',
    delivered_to VARCHAR(150),
    attempts INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 5,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    ip_address INET,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_otp_purpose CHECK (purpose IN ('login','password_reset','phone_verify','email_verify','sensitive_action')),
    CONSTRAINT chk_otp_channel CHECK (delivery_channel IN ('sms','email','whatsapp'))
);
CREATE INDEX idx_otp_user_purpose ON otp_codes(user_id, purpose) WHERE consumed_at IS NULL;
CREATE INDEX idx_otp_expires ON otp_codes(expires_at);


CREATE TABLE password_resets (
    reset_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    requested_ip INET,
    requested_user_agent TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    used_ip INET,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_password_resets_user ON password_resets(user_id);
CREATE INDEX idx_password_resets_expires ON password_resets(expires_at);


CREATE TABLE login_attempts (
    attempt_id BIGSERIAL PRIMARY KEY,
    email VARCHAR(150) NOT NULL,
    user_id BIGINT REFERENCES accounts(user_id) ON DELETE SET NULL,
    ip_address INET,
    user_agent TEXT,
    success BOOLEAN NOT NULL,
    failure_reason VARCHAR(100),
    attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_login_attempts_email_time ON login_attempts(email, attempted_at DESC);
CREATE INDEX idx_login_attempts_ip_time ON login_attempts(ip_address, attempted_at DESC);
CREATE INDEX idx_login_attempts_user_time ON login_attempts(user_id, attempted_at DESC) WHERE user_id IS NOT NULL;


CREATE TABLE employment_timeline (
    timeline_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    position_code VARCHAR(6) NOT NULL REFERENCES positions(position_code) ON DELETE RESTRICT,
    department_code VARCHAR(5) NOT NULL REFERENCES departments(department_code) ON DELETE RESTRICT,
    role_code VARCHAR(5) NOT NULL REFERENCES roles(role_code) ON DELETE RESTRICT,
    started_at DATE NOT NULL,
    ended_at DATE,
    change_reason VARCHAR(50),
    is_visible_on_profile BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by_user_id BIGINT REFERENCES accounts(user_id) ON DELETE SET NULL,
    CONSTRAINT chk_timeline_dates CHECK (ended_at IS NULL OR ended_at >= started_at),
    CONSTRAINT chk_timeline_reason CHECK (change_reason IS NULL OR change_reason IN ('hired','promotion','transfer','demotion','rotation','contract_end','retirement','termination','resignation','other'))
);
CREATE INDEX idx_timeline_user ON employment_timeline(user_id, started_at DESC);
CREATE INDEX idx_timeline_active ON employment_timeline(user_id) WHERE ended_at IS NULL;
CREATE INDEX idx_timeline_position ON employment_timeline(position_code);


CREATE TABLE profile_photos (
    photo_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    file_path VARCHAR(500) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(50) NOT NULL,
    file_size_bytes INT NOT NULL,
    width_px INT,
    height_px INT,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    uploaded_by_user_id BIGINT REFERENCES accounts(user_id) ON DELETE SET NULL,
    archived_at TIMESTAMPTZ,
    CONSTRAINT chk_photo_mime CHECK (mime_type IN ('image/jpeg','image/png','image/webp')),
    CONSTRAINT chk_photo_size CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880)
);
CREATE INDEX idx_photos_user_active ON profile_photos(user_id) WHERE is_active = TRUE;
CREATE UNIQUE INDEX idx_one_active_photo_per_user ON profile_photos(user_id) WHERE is_active = TRUE;


CREATE TABLE audit_logs (
    log_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES accounts(user_id) ON DELETE SET NULL,
    action_type VARCHAR(50) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100),
    before_state JSONB,
    after_state JSONB,
    ip_address INET,
    user_agent TEXT,
    session_id BIGINT REFERENCES sessions(session_id) ON DELETE SET NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_user_time ON audit_logs(user_id, occurred_at DESC);
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_action_time ON audit_logs(action_type, occurred_at DESC);
CREATE INDEX idx_audit_metadata ON audit_logs USING GIN (metadata);


CREATE TABLE user_activity (
    activity_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    activity_type VARCHAR(50) NOT NULL,
    description VARCHAR(500),
    ip_address INET,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_user_activity_user_time ON user_activity(user_id, occurred_at DESC);
CREATE INDEX idx_user_activity_type ON user_activity(activity_type, occurred_at DESC);


CREATE TABLE translations (
    translation_id BIGSERIAL PRIMARY KEY,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    locale VARCHAR(5) NOT NULL,
    field_name VARCHAR(50) NOT NULL,
    translated_value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by_user_id BIGINT REFERENCES accounts(user_id) ON DELETE SET NULL,
    UNIQUE (entity_type, entity_id, locale, field_name),
    CONSTRAINT chk_translation_locale CHECK (locale IN ('en','rw','fr'))
);
CREATE INDEX idx_translations_lookup ON translations(entity_type, entity_id, locale);


CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_timestamp_departments BEFORE UPDATE ON departments FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
CREATE TRIGGER set_timestamp_roles BEFORE UPDATE ON roles FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
CREATE TRIGGER set_timestamp_positions BEFORE UPDATE ON positions FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
CREATE TRIGGER set_timestamp_clusters BEFORE UPDATE ON clusters FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
CREATE TRIGGER set_timestamp_accounts BEFORE UPDATE ON accounts FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
CREATE TRIGGER set_timestamp_accounts_info BEFORE UPDATE ON accounts_info FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
CREATE TRIGGER set_timestamp_translations BEFORE UPDATE ON translations FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
