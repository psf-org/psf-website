-- ============================================================
-- psf_apex — content publishing schema
-- Phase 15.0
-- ============================================================
-- Tables:
--   article_categories  — taxonomy for articles
--   articles            — news, press releases, blog posts
--   banners             — homepage hero / carousel slides
--   events              — upcoming and past events
--   galleries           — named photo collections
--   gallery_items       — individual photos inside a gallery
--   partners            — sponsors, partners, government, NGOs
--
-- Multilang convention: <field>_en (required), <field>_rw and <field>_fr
-- optional. Frontend falls back to _en when a locale field is empty.
-- ============================================================

-- ============================================================
-- Trigger function: auto-update updated_at on UPDATE
-- ============================================================
CREATE OR REPLACE FUNCTION trigger_set_updated_at() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ============================================================
-- article_categories — taxonomy
-- ============================================================
CREATE TABLE article_categories (
    category_id   BIGSERIAL PRIMARY KEY,
    slug          VARCHAR(50)  NOT NULL UNIQUE,
    name_en       VARCHAR(100) NOT NULL,
    name_rw       VARCHAR(100),
    name_fr       VARCHAR(100),
    description_en TEXT,
    description_rw TEXT,
    description_fr TEXT,
    display_order INT          NOT NULL DEFAULT 0,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    metadata      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_category_slug CHECK (slug ~ '^[a-z0-9-]+$')
);
CREATE INDEX idx_categories_active_order ON article_categories(is_active, display_order);
CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON article_categories
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


-- ============================================================
-- articles — news, press releases, posts
-- ============================================================
CREATE TABLE articles (
    article_id    BIGSERIAL PRIMARY KEY,
    slug          VARCHAR(200) NOT NULL UNIQUE,

    -- Multilang title
    title_en      VARCHAR(300) NOT NULL,
    title_rw      VARCHAR(300),
    title_fr      VARCHAR(300),

    -- Multilang excerpt (short summary for cards/listings)
    excerpt_en    VARCHAR(500),
    excerpt_rw    VARCHAR(500),
    excerpt_fr    VARCHAR(500),

    -- Multilang body (HTML or markdown)
    body_en       TEXT         NOT NULL,
    body_rw       TEXT,
    body_fr       TEXT,

    -- Media
    featured_image_path VARCHAR(500),
    featured_image_alt_en VARCHAR(300),
    featured_image_alt_rw VARCHAR(300),
    featured_image_alt_fr VARCHAR(300),

    -- Publishing
    status        VARCHAR(20)  NOT NULL DEFAULT 'draft',
    published_at  TIMESTAMPTZ,

    -- Authorship — cross-database reference to psf_accounts.accounts.user_id
    -- Not a FK because it's a different database; just store the ID
    author_user_id  BIGINT NOT NULL,
    author_name_cached VARCHAR(300),

    -- Taxonomy
    category_id   BIGINT REFERENCES article_categories(category_id) ON DELETE SET NULL,
    tags          JSONB        NOT NULL DEFAULT '[]'::jsonb,

    -- SEO
    seo_title_en        VARCHAR(300),
    seo_description_en  VARCHAR(500),
    seo_title_rw        VARCHAR(300),
    seo_description_rw  VARCHAR(500),
    seo_title_fr        VARCHAR(300),
    seo_description_fr  VARCHAR(500),

    -- Discoverability flags
    is_featured   BOOLEAN      NOT NULL DEFAULT FALSE,
    ai_indexable  BOOLEAN      NOT NULL DEFAULT TRUE,
    is_public_visible BOOLEAN  NOT NULL DEFAULT TRUE,

    -- Telemetry
    view_count    INT          NOT NULL DEFAULT 0,

    -- Generic
    metadata      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_article_status CHECK (status IN ('draft','review','published','archived')),
    CONSTRAINT chk_article_slug CHECK (slug ~ '^[a-z0-9-]+$'),
    CONSTRAINT chk_article_published_state CHECK (
        (status = 'published' AND published_at IS NOT NULL) OR
        (status <> 'published')
    )
);
CREATE INDEX idx_articles_status_published ON articles(status, published_at DESC);
CREATE INDEX idx_articles_category ON articles(category_id);
CREATE INDEX idx_articles_featured ON articles(is_featured, published_at DESC) WHERE is_featured = TRUE;
CREATE INDEX idx_articles_tags ON articles USING GIN(tags);
CREATE INDEX idx_articles_author ON articles(author_user_id);
CREATE TRIGGER trg_articles_updated_at BEFORE UPDATE ON articles
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


-- ============================================================
-- banners — homepage hero / carousel slides
-- ============================================================
CREATE TABLE banners (
    banner_id     BIGSERIAL PRIMARY KEY,

    title_en      VARCHAR(300),
    title_rw      VARCHAR(300),
    title_fr      VARCHAR(300),
    subtitle_en   VARCHAR(500),
    subtitle_rw   VARCHAR(500),
    subtitle_fr   VARCHAR(500),

    image_path    VARCHAR(500) NOT NULL,
    image_alt_en  VARCHAR(300),
    image_alt_rw  VARCHAR(300),
    image_alt_fr  VARCHAR(300),

    -- Optional call-to-action
    link_url      VARCHAR(500),
    link_label_en VARCHAR(100),
    link_label_rw VARCHAR(100),
    link_label_fr VARCHAR(100),

    -- Ordering and visibility
    display_order INT          NOT NULL DEFAULT 0,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,

    -- Time-bounded display window (NULL = always)
    starts_at     TIMESTAMPTZ,
    ends_at       TIMESTAMPTZ,

    metadata      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_banners_active_order ON banners(is_active, display_order);
CREATE INDEX idx_banners_window ON banners(starts_at, ends_at) WHERE is_active = TRUE;
CREATE TRIGGER trg_banners_updated_at BEFORE UPDATE ON banners
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


-- ============================================================
-- events — upcoming and past events
-- ============================================================
CREATE TABLE events (
    event_id      BIGSERIAL PRIMARY KEY,
    slug          VARCHAR(200) NOT NULL UNIQUE,

    title_en      VARCHAR(300) NOT NULL,
    title_rw      VARCHAR(300),
    title_fr      VARCHAR(300),

    description_en TEXT        NOT NULL,
    description_rw TEXT,
    description_fr TEXT,

    featured_image_path VARCHAR(500),

    -- Event timing
    starts_at     TIMESTAMPTZ  NOT NULL,
    ends_at       TIMESTAMPTZ,
    timezone      VARCHAR(50)  NOT NULL DEFAULT 'Africa/Kigali',

    -- Location
    location_name VARCHAR(300),
    address       VARCHAR(500),
    city          VARCHAR(100) DEFAULT 'Kigali',
    country       VARCHAR(50)  DEFAULT 'Rwanda',
    is_online     BOOLEAN      NOT NULL DEFAULT FALSE,
    online_url    VARCHAR(500),

    -- Lifecycle
    status        VARCHAR(20)  NOT NULL DEFAULT 'upcoming',
    is_featured   BOOLEAN      NOT NULL DEFAULT FALSE,

    -- Registration
    registration_url    VARCHAR(500),
    registration_opens  TIMESTAMPTZ,
    registration_closes TIMESTAMPTZ,
    capacity            INT,

    -- Authorship — cross-DB reference (no FK)
    created_by_user_id  BIGINT NOT NULL,

    -- Discoverability
    ai_indexable  BOOLEAN      NOT NULL DEFAULT TRUE,
    is_public_visible BOOLEAN  NOT NULL DEFAULT TRUE,

    metadata      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_event_status CHECK (status IN ('draft','upcoming','ongoing','completed','cancelled')),
    CONSTRAINT chk_event_slug CHECK (slug ~ '^[a-z0-9-]+$'),
    CONSTRAINT chk_event_dates CHECK (ends_at IS NULL OR ends_at >= starts_at)
);
CREATE INDEX idx_events_starts_at ON events(starts_at DESC);
CREATE INDEX idx_events_status ON events(status, starts_at DESC);
CREATE INDEX idx_events_featured ON events(is_featured, starts_at DESC) WHERE is_featured = TRUE;
CREATE TRIGGER trg_events_updated_at BEFORE UPDATE ON events
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


-- ============================================================
-- galleries — named photo collections
-- ============================================================
CREATE TABLE galleries (
    gallery_id    BIGSERIAL PRIMARY KEY,
    slug          VARCHAR(200) NOT NULL UNIQUE,
    title_en      VARCHAR(300) NOT NULL,
    title_rw      VARCHAR(300),
    title_fr      VARCHAR(300),
    description_en TEXT,
    description_rw TEXT,
    description_fr TEXT,

    cover_image_path VARCHAR(500),

    related_event_id BIGINT REFERENCES events(event_id) ON DELETE SET NULL,

    is_published  BOOLEAN      NOT NULL DEFAULT FALSE,
    published_at  TIMESTAMPTZ,
    is_featured   BOOLEAN      NOT NULL DEFAULT FALSE,
    display_order INT          NOT NULL DEFAULT 0,

    created_by_user_id BIGINT NOT NULL,

    metadata      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_gallery_slug CHECK (slug ~ '^[a-z0-9-]+$')
);
CREATE INDEX idx_galleries_published ON galleries(is_published, published_at DESC);
CREATE INDEX idx_galleries_event ON galleries(related_event_id);
CREATE TRIGGER trg_galleries_updated_at BEFORE UPDATE ON galleries
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


-- ============================================================
-- gallery_items — individual photos within a gallery
-- ============================================================
CREATE TABLE gallery_items (
    item_id       BIGSERIAL PRIMARY KEY,
    gallery_id    BIGINT       NOT NULL REFERENCES galleries(gallery_id) ON DELETE CASCADE,

    image_path    VARCHAR(500) NOT NULL,
    image_alt_en  VARCHAR(300),
    image_alt_rw  VARCHAR(300),
    image_alt_fr  VARCHAR(300),

    caption_en    VARCHAR(500),
    caption_rw    VARCHAR(500),
    caption_fr    VARCHAR(500),

    -- EXIF / capture metadata
    photographer  VARCHAR(200),
    captured_at   TIMESTAMPTZ,
    width_px      INT,
    height_px     INT,
    file_size_bytes BIGINT,

    display_order INT          NOT NULL DEFAULT 0,

    metadata      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_gallery_items_order ON gallery_items(gallery_id, display_order);


-- ============================================================
-- partners — sponsors, partners, government bodies, NGOs
-- ============================================================
CREATE TABLE partners (
    partner_id    BIGSERIAL PRIMARY KEY,
    slug          VARCHAR(200) NOT NULL UNIQUE,

    name          VARCHAR(300) NOT NULL,
    description_en TEXT,
    description_rw TEXT,
    description_fr TEXT,

    logo_path     VARCHAR(500),
    website_url   VARCHAR(500),

    -- Type classification
    partner_type  VARCHAR(50)  NOT NULL DEFAULT 'partner',

    -- Display
    display_order INT          NOT NULL DEFAULT 0,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    is_featured   BOOLEAN      NOT NULL DEFAULT FALSE,

    -- Optional partnership window
    partnership_started DATE,
    partnership_ended   DATE,

    metadata      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_partner_slug CHECK (slug ~ '^[a-z0-9-]+$'),
    CONSTRAINT chk_partner_type CHECK (
        partner_type IN ('partner','sponsor','government','ngo','private_sector','academic','media','international')
    )
);
CREATE INDEX idx_partners_active_order ON partners(is_active, display_order);
CREATE INDEX idx_partners_type ON partners(partner_type, display_order);
CREATE INDEX idx_partners_featured ON partners(is_featured, display_order) WHERE is_featured = TRUE;
CREATE TRIGGER trg_partners_updated_at BEFORE UPDATE ON partners
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


-- ============================================================
-- End of schema. Total: 7 tables.
-- ============================================================
