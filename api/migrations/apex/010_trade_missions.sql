BEGIN;

CREATE TABLE trade_missions (
    mission_id              BIGSERIAL    PRIMARY KEY,
    mission_code            VARCHAR(50)  NOT NULL UNIQUE,   -- e.g. "TM-2026-DUBAI"
    slug                    VARCHAR(200) NOT NULL UNIQUE,

    -- Multilang title / summary / content
    title_en                VARCHAR(300) NOT NULL,
    title_rw                VARCHAR(300),
    title_fr                VARCHAR(300),

    summary_en              TEXT,
    summary_rw              TEXT,
    summary_fr              TEXT,

    content_en              TEXT,
    content_rw              TEXT,
    content_fr              TEXT,

    -- Destination
    destination_country     VARCHAR(100) NOT NULL,
    destination_city        VARCHAR(100),
    country_iso2            VARCHAR(2),                    -- for flag rendering
    country_flag_emoji      VARCHAR(8),                    -- precomputed (optional)

    -- Dates
    departure_date          DATE         NOT NULL,
    return_date             DATE         NOT NULL,
    registration_deadline   DATE,

    -- Logistics
    max_participants        INTEGER,
    current_participants    INTEGER NOT NULL DEFAULT 0,
    lead_organizer_user_id  BIGINT,                        -- cross-DB ref to psf_accounts.accounts
    lead_organizer_name_cached    VARCHAR(200),
    lead_organizer_email_cached   VARCHAR(200),

    -- Targeting
    target_industries       JSONB        NOT NULL DEFAULT '[]'::jsonb,
                                                           -- ["agribusiness","ict","manufacturing"]
    target_cluster_codes    JSONB        NOT NULL DEFAULT '[]'::jsonb,
                                                           -- ["AGRI","INDUSTRY"]

    -- Media
    cover_image_path        VARCHAR(500),
    gallery_images          JSONB        NOT NULL DEFAULT '[]'::jsonb,

    -- External registration link (alternative to internal registration flow)
    registration_url        VARCHAR(500),

    -- Lifecycle
    status                  VARCHAR(20)  NOT NULL DEFAULT 'draft',
                                                           -- draft|open|closed|completed|cancelled
    is_featured             BOOLEAN      NOT NULL DEFAULT false,
    is_publicly_visible     BOOLEAN      NOT NULL DEFAULT false,

    metadata                JSONB        NOT NULL DEFAULT '{}'::jsonb,

    created_by_user_id      BIGINT,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_tm_status       CHECK (status IN ('draft','open','closed','completed','cancelled')),
    CONSTRAINT chk_tm_dates        CHECK (return_date >= departure_date)
);

CREATE INDEX idx_tm_status_dates   ON trade_missions (status, departure_date DESC);
CREATE INDEX idx_tm_public         ON trade_missions (is_publicly_visible, status, departure_date DESC)
    WHERE is_publicly_visible = true AND status IN ('open','closed','completed');
CREATE INDEX idx_tm_industries     ON trade_missions USING GIN (target_industries);
CREATE INDEX idx_tm_clusters       ON trade_missions USING GIN (target_cluster_codes);
CREATE INDEX idx_tm_country        ON trade_missions (country_iso2);


-- Interest / registration tracking
CREATE TABLE trade_mission_registrations (
    registration_id        BIGSERIAL    PRIMARY KEY,
    mission_id             BIGINT       NOT NULL REFERENCES trade_missions(mission_id) ON DELETE CASCADE,

    -- Registrant info (could be member or visitor)
    registrant_name        VARCHAR(200) NOT NULL,
    registrant_email       VARCHAR(200) NOT NULL,
    registrant_phone       VARCHAR(50),
    company_name           VARCHAR(200),
    job_title              VARCHAR(150),
    industry               VARCHAR(100),
    is_psf_member          BOOLEAN      NOT NULL DEFAULT false,
    psf_member_id          VARCHAR(100),    -- optional, if provided
    cluster_code           VARCHAR(20),     -- optional

    -- Free-text fields
    objectives             TEXT,
    notes                  TEXT,

    -- Status
    status                 VARCHAR(20)  NOT NULL DEFAULT 'interested',
                                              -- interested|confirmed|waitlisted|cancelled|attended
    confirmed_at           TIMESTAMPTZ,
    cancelled_at           TIMESTAMPTZ,

    -- Tracking
    source                 VARCHAR(50)  NOT NULL DEFAULT 'website',
    ip_address             VARCHAR(45),
    user_agent             TEXT,

    metadata               JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_tmr_status CHECK (status IN ('interested','confirmed','waitlisted','cancelled','attended'))
);

CREATE INDEX idx_tmr_mission       ON trade_mission_registrations (mission_id, status, created_at DESC);
CREATE INDEX idx_tmr_email         ON trade_mission_registrations (LOWER(registrant_email));


-- Timestamp triggers
DROP TRIGGER IF EXISTS trg_trade_missions_stamp_timestamps ON trade_missions;
CREATE TRIGGER trg_trade_missions_stamp_timestamps
    BEFORE INSERT OR UPDATE ON trade_missions
    FOR EACH ROW EXECUTE FUNCTION trigger_stamp_timestamps();

DROP TRIGGER IF EXISTS trg_trade_mission_registrations_stamp_timestamps ON trade_mission_registrations;
CREATE TRIGGER trg_trade_mission_registrations_stamp_timestamps
    BEFORE INSERT OR UPDATE ON trade_mission_registrations
    FOR EACH ROW EXECUTE FUNCTION trigger_stamp_timestamps();

COMMIT;
