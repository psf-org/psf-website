-- ============================================================
-- 022_sms_campaigns.sql — Bulk SMS campaigns with per-recipient tracking
-- ============================================================
BEGIN;

CREATE TABLE sms_campaigns (
    campaign_id BIGSERIAL PRIMARY KEY,
    name VARCHAR(300) NOT NULL,
    message_body TEXT NOT NULL,
    segment_count INTEGER NOT NULL DEFAULT 1,

    sender_user_id BIGINT NOT NULL REFERENCES accounts(user_id) ON DELETE RESTRICT,
    sender_name_cached VARCHAR(300),

    total_recipients INTEGER NOT NULL DEFAULT 0,
    total_sent INTEGER NOT NULL DEFAULT 0,
    total_delivered INTEGER NOT NULL DEFAULT 0,
    total_failed INTEGER NOT NULL DEFAULT 0,

    credits_used INTEGER NOT NULL DEFAULT 0,
    cost_estimate_rwf NUMERIC(12, 2) NOT NULL DEFAULT 0,

    status VARCHAR(20) NOT NULL DEFAULT 'draft',
    sent_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_sms_campaign_status CHECK (
        status IN ('draft', 'queued', 'sending', 'completed', 'failed', 'cancelled')
    )
);
CREATE INDEX idx_sms_campaigns_sender ON sms_campaigns(sender_user_id, created_at DESC);
CREATE INDEX idx_sms_campaigns_status ON sms_campaigns(status, created_at DESC);

CREATE TRIGGER trg_sms_campaigns_updated_at BEFORE UPDATE ON sms_campaigns
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();


CREATE TABLE sms_campaign_recipients (
    recipient_id BIGSERIAL PRIMARY KEY,
    campaign_id BIGINT NOT NULL REFERENCES sms_campaigns(campaign_id) ON DELETE CASCADE,
    phone_number VARCHAR(20) NOT NULL,  -- E.164 without + (e.g. "250788123456")

    status VARCHAR(20) NOT NULL DEFAULT 'queued',
    error_message VARCHAR(500),
    external_message_id VARCHAR(100),  -- InTouch's returned ID for status lookup
    credits_used INTEGER NOT NULL DEFAULT 0,
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_sms_recipient_status CHECK (
        status IN ('queued', 'sending', 'sent', 'delivered', 'failed', 'invalid_phone')
    ),
    CONSTRAINT chk_sms_phone_format CHECK (phone_number ~ '^[0-9]{9,15}$')
);
CREATE INDEX idx_sms_recipients_campaign_status ON sms_campaign_recipients(campaign_id, status);
CREATE INDEX idx_sms_recipients_phone ON sms_campaign_recipients(phone_number);

COMMIT;
