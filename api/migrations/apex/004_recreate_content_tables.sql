-- ============================================================
-- 004_recreate_content_tables.sql
--   Recreate events, galleries, gallery_items, partners with the
--   canonical schema matching the Phase 15.3-15.5 ORM models.
--   Safe to apply: no production data in these tables yet.
-- ============================================================

BEGIN;

-- Drop in dependency order (gallery_items references galleries; galleries references events)
DROP TABLE IF EXISTS gallery_items CASCADE;
DROP TABLE IF EXISTS galleries CASCADE;
DROP TABLE IF EXISTS partners CASCADE;
DROP TABLE IF EXISTS events CASCADE;


-- ----------------------------------------------------------------
-- events
-- ----------------------------------------------------------------
CREATE TABLE events (
    event_id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(200) NOT NULL UNIQUE,

    title_en VARCHAR(300) NOT NULL,
    title_rw VARCHAR(300),
    title_fr VARCHAR(300),
    description_en TEXT,
    description_rw TEXT,
    description_fr TEXT,

    -- Location is a single field; venues have one canonical name
    location_name VARCHAR(300),
    location_address VARCHAR(500),

    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ,
    is_all_day BOOLEAN NOT NULL DEFAULT FALSE,

    cover_image_path VARCHAR(500),
    cover_image_alt_en VARCHAR(300),

    registration_required BOOLEAN NOT NULL DEFAULT FALSE,
    registration_url VARCHAR(500),
    attendee_capacity INTEGER,

    status VARCHAR(20) NOT NULL DEFAULT 'draft',
    published_at TIMESTAMPTZ,

    author_user_id BIGINT NOT NULL,
    author_name_cached VARCHAR(300),

    view_count INTEGER NOT NULL DEFAULT 0,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    ai_indexable BOOLEAN NOT NULL DEFAULT TRUE,
    is_public_visible BOOLEAN NOT NULL DEFAULT TRUE,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_events_status CHECK (status IN ('draft','review','published','archived')),
    CONSTRAINT chk_events_slug CHECK (slug ~ '^[a-z0-9-]+$')
);
CREATE INDEX idx_events_status_starts ON events(status, starts_at DESC);
CREATE INDEX idx_events_starts ON events(starts_at DESC);
CREATE INDEX idx_events_published ON events(published_at DESC) WHERE status = 'published';
CREATE INDEX idx_events_featured ON events(is_featured, starts_at DESC) WHERE is_featured = TRUE;

CREATE TRIGGER trg_events_updated_at BEFORE UPDATE ON events
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


-- ----------------------------------------------------------------
-- galleries
-- ----------------------------------------------------------------
CREATE TABLE galleries (
    gallery_id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(200) NOT NULL UNIQUE,

    title_en VARCHAR(300) NOT NULL,
    title_rw VARCHAR(300),
    title_fr VARCHAR(300),
    description_en TEXT,
    description_rw TEXT,
    description_fr TEXT,

    cover_image_path VARCHAR(500),
    event_id BIGINT REFERENCES events(event_id) ON DELETE SET NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'draft',
    published_at TIMESTAMPTZ,

    author_user_id BIGINT NOT NULL,
    author_name_cached VARCHAR(300),

    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    ai_indexable BOOLEAN NOT NULL DEFAULT TRUE,
    is_public_visible BOOLEAN NOT NULL DEFAULT TRUE,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_galleries_status CHECK (status IN ('draft','published','archived')),
    CONSTRAINT chk_galleries_slug CHECK (slug ~ '^[a-z0-9-]+$')
);
CREATE INDEX idx_galleries_status ON galleries(status, updated_at DESC);
CREATE INDEX idx_galleries_event ON galleries(event_id) WHERE event_id IS NOT NULL;

CREATE TRIGGER trg_galleries_updated_at BEFORE UPDATE ON galleries
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


-- ----------------------------------------------------------------
-- gallery_items
-- ----------------------------------------------------------------
CREATE TABLE gallery_items (
    item_id BIGSERIAL PRIMARY KEY,
    gallery_id BIGINT NOT NULL REFERENCES galleries(gallery_id) ON DELETE CASCADE,

    image_path VARCHAR(500) NOT NULL,
    caption_en VARCHAR(500),
    caption_rw VARCHAR(500),
    caption_fr VARCHAR(500),
    alt_en VARCHAR(300),
    alt_rw VARCHAR(300),
    alt_fr VARCHAR(300),

    display_order INTEGER NOT NULL DEFAULT 0,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_gallery_items_gallery_order ON gallery_items(gallery_id, display_order);


-- ----------------------------------------------------------------
-- partners
-- ----------------------------------------------------------------
CREATE TABLE partners (
    partner_id BIGSERIAL PRIMARY KEY,
    slug VARCHAR(200) NOT NULL UNIQUE,

    name VARCHAR(300) NOT NULL,

    description_en TEXT,
    description_rw TEXT,
    description_fr TEXT,

    logo_path VARCHAR(500),
    website_url VARCHAR(500),

    category VARCHAR(50) NOT NULL DEFAULT 'standard',
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_partners_slug CHECK (slug ~ '^[a-z0-9-]+$'),
    CONSTRAINT chk_partners_category CHECK (category IN ('platinum','gold','silver','bronze','media','institutional','standard'))
);
CREATE INDEX idx_partners_category_order ON partners(category, display_order);
CREATE INDEX idx_partners_active ON partners(is_active) WHERE is_active = TRUE;

CREATE TRIGGER trg_partners_updated_at BEFORE UPDATE ON partners
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


COMMIT;
