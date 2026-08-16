-- ============================================================
-- 007_clusters_associations.sql  (psf_apex)
-- Clusters (5 fixed), cluster leadership timeline, associations.
-- All FKs to accounts.user_id are bare BIGINT (cross-DB — validated app-side).
-- ============================================================

BEGIN;

-- ============================================================
-- TABLE: clusters
-- ============================================================
CREATE TABLE clusters (
    cluster_id              BIGSERIAL     PRIMARY KEY,
    cluster_code            VARCHAR(20)   UNIQUE NOT NULL,
    slug                    VARCHAR(50)   UNIQUE NOT NULL,

    -- Multilang labels
    name_en                 VARCHAR(200)  NOT NULL,
    name_rw                 VARCHAR(200),
    name_fr                 VARCHAR(200),
    tagline_en              VARCHAR(300),
    tagline_rw              VARCHAR(300),
    tagline_fr              VARCHAR(300),
    description_en          TEXT,            -- Short blurb (1-2 paragraphs)
    description_rw          TEXT,
    description_fr          TEXT,
    content_en              TEXT,            -- Long-form body (strategic plan, etc.)
    content_rw              TEXT,
    content_fr              TEXT,

    -- Visual
    cover_image_path        VARCHAR(500),    -- /uploads/clusters/<id>/cover.webp
    icon_image_path         VARCHAR(500),

    -- Visibility controls
    status                  VARCHAR(20)   NOT NULL DEFAULT 'active',
    associations_publicly_visible BOOLEAN NOT NULL DEFAULT FALSE,
                                            -- Per-cluster gate: cluster leader toggles
                                            -- whether the list of associations renders
                                            -- on public site for this cluster.
    display_order           INTEGER       NOT NULL DEFAULT 0,

    metadata                JSONB         NOT NULL DEFAULT '{}'::jsonb,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_cluster_status CHECK (status IN ('active','inactive','archived'))
);

CREATE INDEX idx_clusters_status_order
    ON clusters (status, display_order)
    WHERE status = 'active';

CREATE INDEX idx_clusters_slug ON clusters (slug);


-- ============================================================
-- TABLE: cluster_leaders  (historical timeline)
-- ============================================================
-- staff_user_id FKs to accounts(user_id) in psf_accounts DB.
-- Stored as bare BIGINT because cross-database FKs aren't enforceable.
-- Service layer validates the user exists + has appropriate role.
-- ============================================================
CREATE TABLE cluster_leaders (
    leader_id               BIGSERIAL     PRIMARY KEY,
    cluster_id              BIGINT        NOT NULL
                                          REFERENCES clusters(cluster_id) ON DELETE CASCADE,

    -- Cross-DB ref to accounts.user_id (psf_accounts.accounts)
    staff_user_id           BIGINT        NOT NULL,
    staff_name_cached       VARCHAR(300)  NOT NULL,
    staff_position_cached   VARCHAR(200),   -- e.g. "Head of Agriculture and Livestock Cluster"
    staff_email_cached      VARCHAR(300),
    staff_photo_path        VARCHAR(500),

    title                   VARCHAR(200)  NOT NULL,    -- "Head of Industry Cluster", "Acting Head"
    bio_en                  TEXT,
    bio_rw                  TEXT,
    bio_fr                  TEXT,

    -- Tenure window
    term_start              DATE          NOT NULL,
    term_end                DATE,             -- NULL = currently serving
    is_current              BOOLEAN       NOT NULL DEFAULT TRUE,
                                              -- Cached for index-friendly lookups.
                                              -- Service keeps it consistent with term_end.

    -- Optional rich content per leader (initiatives, achievements)
    achievements_en         TEXT,
    achievements_rw         TEXT,
    achievements_fr         TEXT,

    metadata                JSONB         NOT NULL DEFAULT '{}'::jsonb,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_cluster_leader_window
        CHECK (term_end IS NULL OR term_end >= term_start),
    CONSTRAINT chk_cluster_leader_current
        CHECK ((is_current = TRUE  AND term_end IS NULL)
            OR (is_current = FALSE AND term_end IS NOT NULL))
);

-- One current leader per cluster (enforced by partial unique index)
CREATE UNIQUE INDEX uq_cluster_one_current_leader
    ON cluster_leaders (cluster_id)
    WHERE is_current = TRUE;

CREATE INDEX idx_cluster_leaders_cluster_term
    ON cluster_leaders (cluster_id, term_start DESC);

CREATE INDEX idx_cluster_leaders_staff
    ON cluster_leaders (staff_user_id);


-- ============================================================
-- TABLE: associations
-- ============================================================
-- Each cluster has many associations. Public visibility per-association
-- AND per-cluster (clusters.associations_publicly_visible) — both must be
-- true for an association to render on the public site.
--
-- managed_by_user_id is the PSF staff in charge of this association.
-- Cross-DB ref to accounts(user_id) — validated app-side.
-- ============================================================
CREATE TABLE associations (
    association_id          BIGSERIAL     PRIMARY KEY,
    cluster_id              BIGINT        NOT NULL
                                          REFERENCES clusters(cluster_id) ON DELETE RESTRICT,

    association_name        VARCHAR(300)  NOT NULL,
    association_code        VARCHAR(30),                -- short slug/acronym e.g. 'RMA', 'RWVCA'
    description             TEXT,

    -- Leader info (external person — chamber leaders, business CEOs, etc.)
    leader_name             VARCHAR(300)  NOT NULL,
    leader_position         VARCHAR(150)  NOT NULL DEFAULT 'Chairperson',
    leader_photo_path       VARCHAR(500),
    leader_bio              TEXT,

    -- Business / contact details
    company_name            VARCHAR(300),
    tin_number              VARCHAR(20),
    email                   VARCHAR(300),
    telephone               VARCHAR(50),
    address                 VARCHAR(500),
    website_url             VARCHAR(500),

    -- PSF staff in charge (cross-DB ref to accounts.user_id)
    managed_by_user_id      BIGINT,                     -- nullable; can be assigned later
    managed_by_name_cached  VARCHAR(300),
    managed_by_email_cached VARCHAR(300),

    -- Public visibility (BOTH this AND parent cluster's flag must be true)
    is_publicly_visible     BOOLEAN       NOT NULL DEFAULT FALSE,
    is_featured             BOOLEAN       NOT NULL DEFAULT FALSE,
                                          -- if true, ranks higher in public list

    -- Operational status
    status                  VARCHAR(20)   NOT NULL DEFAULT 'active',

    display_order           INTEGER       NOT NULL DEFAULT 0,
    metadata                JSONB         NOT NULL DEFAULT '{}'::jsonb,
    created_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_assoc_status CHECK (status IN ('active','suspended','archived','applicant'))
);

CREATE INDEX idx_assoc_cluster_order
    ON associations (cluster_id, display_order);

CREATE INDEX idx_assoc_public
    ON associations (cluster_id, is_publicly_visible)
    WHERE is_publicly_visible = TRUE AND status = 'active';

CREATE INDEX idx_assoc_featured
    ON associations (is_featured)
    WHERE is_featured = TRUE;

CREATE INDEX idx_assoc_managed_by
    ON associations (managed_by_user_id)
    WHERE managed_by_user_id IS NOT NULL;


-- ============================================================
-- Ensure local timestamp stamping function exists in psf_apex
-- ============================================================
CREATE OR REPLACE FUNCTION trigger_stamp_timestamps()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ============================================================
-- Apply auto-stamp timestamp trigger (from migration 024)
-- to all three tables.
-- ============================================================
DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['clusters', 'cluster_leaders', 'associations'] LOOP
        EXECUTE format(
            'DROP TRIGGER IF EXISTS trg_%I_stamp_timestamps ON %I',
            t, t
        );
        EXECUTE format(
            'CREATE TRIGGER trg_%I_stamp_timestamps
                 BEFORE INSERT OR UPDATE ON %I
                 FOR EACH ROW EXECUTE FUNCTION trigger_stamp_timestamps()',
            t, t
        );
    END LOOP;
END $$;


-- ============================================================
-- SEED: 5 clusters
-- ============================================================
INSERT INTO clusters
    (cluster_code, slug, name_en, name_rw, name_fr,
     tagline_en, description_en, status, display_order, metadata)
VALUES
    ('AGRI', 'agriculture',
        'Agriculture and Livestock Cluster',
        'Cluster y''Ubuhinzi n''Ubworozi',
        'Cluster Agriculture et Élevage',
        'Strengthening Rwanda''s agriculture and agri-business value chains',
        'The Agriculture and Livestock Cluster brings together agri-business members across the value chain — production, processing, distribution, and exports — to advocate for policies and access services that grow Rwanda''s agriculture sector.',
        'active', 1,
        '{"is_seed": true, "color_accent": "#16a34a"}'::jsonb),

    ('INDUSTRY', 'industry',
        'Industry Cluster',
        'Cluster y''Inganda',
        'Cluster de l''Industrie',
        'Driving manufacturing competitiveness and value addition',
        'The Industry Cluster represents manufacturers and processors across mining, textiles, construction materials, food processing and other industrial sectors, championing policies that strengthen industrial competitiveness and value addition.',
        'active', 2,
        '{"is_seed": true, "color_accent": "#0ea5e9"}'::jsonb),

    ('SERVICE', 'service',
        'Service Cluster',
        'Cluster y''Iserivisi',
        'Cluster des Services',
        'Empowering Rwanda''s services economy',
        'The Service Cluster groups professional services — financial services, hospitality, ICT, transport, security, education, healthcare, consulting, legal, real estate — representing the diverse service economy of Rwanda.',
        'active', 3,
        '{"is_seed": true, "color_accent": "#8b5cf6"}'::jsonb),

    ('TRADE', 'trade',
        'Trade Cluster',
        'Cluster y''Ubucuruzi',
        'Cluster du Commerce',
        'Connecting buyers, sellers, and markets — locally and globally',
        'The Trade Cluster covers importers, exporters, distributors, wholesalers and retailers, advocating for trade facilitation, market access, and a competitive business environment for commerce.',
        'active', 4,
        '{"is_seed": true, "color_accent": "#f97316"}'::jsonb),

    ('SPECIALIZED', 'specialized',
        'Specialized Cluster',
        'Cluster yihariye',
        'Cluster Spécialisé',
        'Youth, women, and persons with disabilities in business',
        'The Specialized Cluster serves Rwanda''s business community segments that require focused support — youth entrepreneurs, women in business, and persons with disabilities — coordinating tailored programs and advocacy.',
        'active', 5,
        '{"is_seed": true, "color_accent": "#ec4899"}'::jsonb)
ON CONFLICT (cluster_code) DO UPDATE
   SET name_en = EXCLUDED.name_en,
       name_rw = EXCLUDED.name_rw,
       name_fr = EXCLUDED.name_fr,
       tagline_en = EXCLUDED.tagline_en,
       description_en = EXCLUDED.description_en,
       updated_at = NOW();

COMMIT;
