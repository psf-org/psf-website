-- ============================================================
-- 006_site_announcements.sql  (psf_apex)
-- Top-bar announcement strip — commemoration / membership / expo / custom
-- ============================================================
BEGIN;

CREATE TABLE site_announcements (
    announcement_id        BIGSERIAL    PRIMARY KEY,

    -- Type drives default theme + permission scope.
    -- Codename 'commemoration' covers Kwibuka commemoration content.
    announcement_type      VARCHAR(30)  NOT NULL,

    -- Layout: 'compact_3zone' is the Kwibuka-style three-zone bar (default);
    -- 'marquee_headline' is single composed headline + optional CTA.
    layout_variant         VARCHAR(20)  NOT NULL DEFAULT 'compact_3zone',

    -- ---------------- CONTENT (all optional per layout zone, multilang) ----------------
    title_en               VARCHAR(200),
    title_rw               VARCHAR(200),
    title_fr               VARCHAR(200),
    subtitle_en            VARCHAR(200),
    subtitle_rw            VARCHAR(200),
    subtitle_fr            VARCHAR(200),
    tagline_en             VARCHAR(300),
    tagline_rw             VARCHAR(300),
    tagline_fr             VARCHAR(300),

    -- ---------------- COUNTDOWN ----------------
    countdown_target_at    TIMESTAMPTZ,                              -- if set, show countdown
    countdown_label_en     VARCHAR(50)  NOT NULL DEFAULT 'DAYS LEFT',
    countdown_label_rw     VARCHAR(50),
    countdown_label_fr     VARCHAR(50),

    -- ---------------- VISUAL ----------------
    background_color       VARCHAR(20)  NOT NULL DEFAULT '#1a1a1a',  -- dark default
    text_color             VARCHAR(20)  NOT NULL DEFAULT '#ffffff',
    accent_color           VARCHAR(20),                               -- countdown number color
    icon_image_path        VARCHAR(500),                              -- /uploads/announcements/<id>/icon.webp
    background_image_path  VARCHAR(500),                              -- optional overlay

    -- ---------------- CTA (optional) ----------------
    cta_label_en           VARCHAR(50),
    cta_label_rw           VARCHAR(50),
    cta_label_fr           VARCHAR(50),
    cta_url                VARCHAR(500),
    cta_open_in_new_tab    BOOLEAN      NOT NULL DEFAULT FALSE,

    -- ---------------- VISIBILITY WINDOW ----------------
    starts_at              TIMESTAMPTZ  NOT NULL,
    ends_at                TIMESTAMPTZ  NOT NULL,

    -- ---------------- WORKFLOW ----------------
    status                 VARCHAR(20)  NOT NULL DEFAULT 'draft',
    --   draft     : not visible to public
    --   published : visible if NOW() between starts_at and ends_at
    --   hidden    : admin manually hidden (overrides window)
    --   archived  : moved out of active rotation, preserved for history

    -- ---------------- SCOPE / ORDERING ----------------
    requires_super_admin   BOOLEAN      NOT NULL DEFAULT FALSE,
    display_order          INTEGER      NOT NULL DEFAULT 0,

    -- ---------------- AUDIT ----------------
    created_by_user_id     BIGINT       NOT NULL,
    created_by_name_cached VARCHAR(300),
    metadata               JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- ---------------- INTEGRITY ----------------
    CONSTRAINT chk_announcement_type
        CHECK (announcement_type IN ('commemoration', 'membership', 'expo', 'custom')),
    CONSTRAINT chk_announcement_layout
        CHECK (layout_variant IN ('compact_3zone', 'marquee_headline')),
    CONSTRAINT chk_announcement_status
        CHECK (status IN ('draft', 'published', 'hidden', 'archived')),
    CONSTRAINT chk_announcement_window
        CHECK (ends_at > starts_at)
);

CREATE INDEX idx_announcements_active
    ON site_announcements (starts_at, ends_at, status, display_order)
    WHERE status = 'published';
CREATE INDEX idx_announcements_type
    ON site_announcements (announcement_type, created_at DESC);
CREATE INDEX idx_announcements_status_created
    ON site_announcements (status, created_at DESC);

CREATE TRIGGER trg_announcements_updated_at
    BEFORE UPDATE ON site_announcements
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


-- ============================================================
-- Seed: Kwibuka 32 commemoration (status=draft so admin can review then publish)
-- ============================================================
INSERT INTO site_announcements (
    announcement_type, layout_variant,
    title_en, title_rw, title_fr,
    subtitle_en, subtitle_rw, subtitle_fr,
    tagline_en, tagline_rw, tagline_fr,
    countdown_target_at,
    countdown_label_en, countdown_label_rw, countdown_label_fr,
    background_color, text_color, accent_color,
    starts_at, ends_at,
    status, requires_super_admin, display_order,
    created_by_user_id, created_by_name_cached,
    metadata
)
VALUES (
    'commemoration', 'compact_3zone',
    'Kwibuka 32',        'Kwibuka 32',          'Kwibuka 32',
    'REMEMBER · UNITE · RENEW',
    'KWIBUKA · TWIYUBAKA · DUSANGIRE',
    'SE SOUVENIR · UNIR · RENOUVELER',
    'Kwibuka Twiyubaka — Urumuri rw''icyizere',
    'Kwibuka Twiyubaka — Urumuri rw''icyizere',
    'Kwibuka Twiyubaka — Urumuri rw''icyizere',
    TIMESTAMPTZ '2026-04-07 00:00:00+02:00',
    'DAYS LEFT', 'IMINSI ISIGAYE', 'JOURS RESTANTS',
    '#0c0c0c', '#ffffff', '#f97316',
    NOW(),
    TIMESTAMPTZ '2026-07-04 00:00:00+02:00',  -- 100-day commemoration period
    'draft', FALSE, 0,
    1,                                          -- assumes gadi user_id=1; adjust if needed
    'System Seed',
    '{"is_seed": true, "edition": 32}'::jsonb
);

COMMIT;
