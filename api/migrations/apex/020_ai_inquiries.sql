BEGIN;
CREATE TABLE IF NOT EXISTS ai_inquiries (
    inquiry_id       BIGSERIAL PRIMARY KEY,
    question         TEXT NOT NULL,
    context_url      VARCHAR(500),
    submitter_name   VARCHAR(300),
    submitter_email  VARCHAR(300),
    language         VARCHAR(10) DEFAULT 'en',
    status           VARCHAR(20) NOT NULL DEFAULT 'new',
    answer           TEXT,
    ip_address       VARCHAR(64),
    user_agent       VARCHAR(400),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    answered_at      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_ai_inquiries_status ON ai_inquiries (status);
CREATE INDEX IF NOT EXISTS ix_ai_inquiries_created ON ai_inquiries (created_at DESC);
COMMIT;
