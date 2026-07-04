BEGIN;

CREATE TABLE page_views (
    view_id           BIGSERIAL    PRIMARY KEY,
    path              VARCHAR(500) NOT NULL,
    session_id_hash   VARCHAR(64)  NOT NULL,   -- SHA-256 of session_id
    referrer_host     VARCHAR(200),            -- domain only, never full URL
    country_code      VARCHAR(2),              -- ISO-2 (or NULL)
    user_agent_class  VARCHAR(16)  NOT NULL DEFAULT 'unknown',
                                               -- mobile | tablet | desktop | bot | unknown
    language          VARCHAR(5),              -- en | rw | fr | null
    viewed_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_ua_class CHECK (user_agent_class IN ('mobile','tablet','desktop','bot','unknown'))
);

-- Hot path: aggregate queries by time + path
CREATE INDEX idx_views_viewed_at         ON page_views (viewed_at DESC);
CREATE INDEX idx_views_path_viewed_at    ON page_views (path, viewed_at DESC);
CREATE INDEX idx_views_country           ON page_views (country_code, viewed_at DESC)
    WHERE country_code IS NOT NULL;
CREATE INDEX idx_views_ua_class          ON page_views (user_agent_class, viewed_at DESC);

-- Dedup helper: don't count the same session viewing the same path twice within a short window
CREATE INDEX idx_views_dedup ON page_views (session_id_hash, path, viewed_at DESC);

-- Daily aggregate (optional optimisation — materialized view refreshed nightly)
-- Skip for v1; query the raw table. Materialize when row count > 5M.

COMMIT;
