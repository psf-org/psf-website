-- 050_ai_knowledge.sql (psf_apex)
-- The assistant's memory (GUIDE-022). Two kinds of rows:
--   * answers written by PSF staff (and cluster heads, for their cluster), with the ways people may ask the question;
--   * public content copied from the site by "Update AI memory" (articles, events, clusters, newsletters), so the
--     assistant can point to it. Only content that is published, public and marked ai_indexable is copied.
-- Search uses PostgreSQL full-text search (no extension, no external service).
BEGIN;

CREATE TABLE IF NOT EXISTS ai_knowledge (
  knowledge_id   BIGSERIAL PRIMARY KEY,
  kind           VARCHAR(20)  NOT NULL CHECK (kind IN ('answer', 'article', 'event', 'cluster', 'newsletter', 'page')),
  source_key     VARCHAR(120),                       -- e.g. article:45 (content rows), NULL for staff answers
  title          VARCHAR(300) NOT NULL,
  questions      TEXT,                               -- ways people ask it, one per line (answers)
  body           TEXT         NOT NULL,
  url            VARCHAR(500),
  cluster_id     INTEGER REFERENCES clusters(cluster_id) ON DELETE SET NULL,
  language       VARCHAR(5)   NOT NULL DEFAULT 'en',
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  updated_by_user_id BIGINT,
  updated_by_name    VARCHAR(300),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  search tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(questions, '')), 'A') ||
    setweight(to_tsvector('simple', left(coalesce(body, ''), 20000)), 'C')
  ) STORED
);
CREATE UNIQUE INDEX IF NOT EXISTS ai_knowledge_source_uq ON ai_knowledge (source_key) WHERE source_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS ai_knowledge_search_idx ON ai_knowledge USING GIN (search);
CREATE INDEX IF NOT EXISTS ai_knowledge_kind_idx ON ai_knowledge (kind, is_active);

COMMIT;
