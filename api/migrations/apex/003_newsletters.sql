-- ============================================================
-- newsletters — monthly PDF documents (Phase 15.1.6)
-- ============================================================
CREATE TABLE newsletters (
    newsletter_id BIGSERIAL PRIMARY KEY,
    slug          VARCHAR(200) NOT NULL UNIQUE,

    title_en      VARCHAR(300) NOT NULL,
    title_rw      VARCHAR(300),
    title_fr      VARCHAR(300),

    description_en TEXT,
    description_rw TEXT,
    description_fr TEXT,

    pdf_path       VARCHAR(500) NOT NULL,
    pdf_size_bytes BIGINT,
    thumbnail_path VARCHAR(500),

    publication_month DATE NOT NULL,

    status        VARCHAR(20)  NOT NULL DEFAULT 'draft',
    published_at  TIMESTAMPTZ,

    author_user_id BIGINT NOT NULL,
    author_name_cached VARCHAR(300),

    download_count INT NOT NULL DEFAULT 0,

    is_featured   BOOLEAN NOT NULL DEFAULT FALSE,
    ai_indexable  BOOLEAN NOT NULL DEFAULT TRUE,
    is_public_visible BOOLEAN NOT NULL DEFAULT TRUE,

    metadata      JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_newsletter_status CHECK (status IN ('draft','published','archived')),
    CONSTRAINT chk_newsletter_slug CHECK (slug ~ '^[a-z0-9-]+$')
);

CREATE INDEX idx_newsletters_status_pubmonth ON newsletters(status, publication_month DESC);
CREATE INDEX idx_newsletters_published_at ON newsletters(published_at DESC) WHERE status = 'published';
CREATE INDEX idx_newsletters_featured ON newsletters(is_featured, publication_month DESC) WHERE is_featured = TRUE;

CREATE TRIGGER trg_newsletters_updated_at BEFORE UPDATE ON newsletters
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
