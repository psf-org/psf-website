BEGIN;

CREATE TABLE newsletter_subscribers (
    subscriber_id     BIGSERIAL    PRIMARY KEY,
    email             VARCHAR(300) NOT NULL UNIQUE,
    full_name         VARCHAR(300),

    -- Subscription metadata
    status            VARCHAR(20)  NOT NULL DEFAULT 'pending',
                                   -- pending | active | unsubscribed | bounced
    language          VARCHAR(5)   NOT NULL DEFAULT 'en',  -- en | rw | fr
    categories        JSONB        NOT NULL DEFAULT '["general"]'::jsonb,

    -- Source tracking
    source            VARCHAR(50)  NOT NULL DEFAULT 'website',
                                   -- website | api | manual_import | api_admin
    source_url        VARCHAR(500),
    ip_address        VARCHAR(45),
    user_agent        TEXT,

    -- Double opt-in (future hardening — not enforced in v1)
    confirmation_token VARCHAR(128),
    confirmed_at      TIMESTAMPTZ,

    -- Unsubscribe
    unsubscribe_token VARCHAR(128) NOT NULL,
    unsubscribed_at   TIMESTAMPTZ,
    unsubscribe_reason TEXT,

    -- Engagement (populated by future newsletter send pipeline)
    last_email_sent_at  TIMESTAMPTZ,
    total_emails_sent   INTEGER NOT NULL DEFAULT 0,
    bounce_count        INTEGER NOT NULL DEFAULT 0,

    metadata          JSONB        NOT NULL DEFAULT '{}'::jsonb,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_newsletter_status CHECK (status IN ('pending','active','unsubscribed','bounced')),
    CONSTRAINT chk_newsletter_language CHECK (language IN ('en','rw','fr'))
);

CREATE INDEX idx_newsletter_status        ON newsletter_subscribers (status);
CREATE INDEX idx_newsletter_email_lower   ON newsletter_subscribers (LOWER(email));
CREATE INDEX idx_newsletter_unsub_token   ON newsletter_subscribers (unsubscribe_token);
CREATE INDEX idx_newsletter_active        ON newsletter_subscribers (status, created_at DESC)
    WHERE status = 'active';
CREATE INDEX idx_newsletter_categories    ON newsletter_subscribers USING GIN (categories);

-- Attach timestamp trigger (from migration apex/007 install)
DROP TRIGGER IF EXISTS trg_newsletter_subscribers_stamp_timestamps ON newsletter_subscribers;
CREATE TRIGGER trg_newsletter_subscribers_stamp_timestamps
    BEFORE INSERT OR UPDATE ON newsletter_subscribers
    FOR EACH ROW EXECUTE FUNCTION trigger_stamp_timestamps();

COMMIT;
