-- ============================================================
-- 005_inbox_messages.sql — Unified inbox for public submissions
-- ============================================================
BEGIN;

CREATE TABLE inbox_messages (
    message_id BIGSERIAL PRIMARY KEY,

    -- WHAT KIND of submission
    category VARCHAR(20) NOT NULL,
    subject VARCHAR(300),
    body TEXT NOT NULL,

    -- WHO submitted
    submitter_name VARCHAR(300) NOT NULL,
    submitter_email VARCHAR(300),
    submitter_phone VARCHAR(50),
    submitter_organization VARCHAR(300),

    -- WHICH SERVICE this concerns (optional)
    service_category VARCHAR(30),
    service_event_id BIGINT REFERENCES events(event_id) ON DELETE SET NULL,

    -- TRIAGE state
    status VARCHAR(20) NOT NULL DEFAULT 'new',
    assigned_to_user_id BIGINT,
    assigned_to_name_cached VARCHAR(300),

    -- RESPONSE (when admin replies)
    response_text TEXT,
    response_via VARCHAR(20),  -- 'email', 'sms', 'phone', 'none'
    responded_at TIMESTAMPTZ,
    responded_by_user_id BIGINT,
    responded_by_name_cached VARCHAR(300),

    -- TESTIMONIAL flags (for public display)
    is_testimonial_approved BOOLEAN NOT NULL DEFAULT FALSE,
    testimonial_display_text TEXT,  -- Optional override if admin wants to edit for display
    testimonial_approved_at TIMESTAMPTZ,
    testimonial_approved_by_user_id BIGINT,

    -- AUDIT / METADATA
    source_url VARCHAR(500),         -- Page they submitted from
    submitter_ip VARCHAR(50),
    submitter_user_agent VARCHAR(500),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_inbox_category CHECK (
        category IN ('contact', 'suggestion', 'complaint', 'testimonial', 'ai_query')
    ),
    CONSTRAINT chk_inbox_status CHECK (
        status IN ('new', 'in_progress', 'resolved', 'spam')
    ),
    CONSTRAINT chk_inbox_service_category CHECK (
        service_category IS NULL OR
        service_category IN ('exhibitions', 'trade_mission', 'advocacy', 'trainings',
                              'health_scheme', 'networking', 'membership', 'other', 'general')
    ),
    CONSTRAINT chk_inbox_response_via CHECK (
        response_via IS NULL OR response_via IN ('email', 'sms', 'phone', 'none')
    ),
    CONSTRAINT chk_inbox_has_contact CHECK (
        submitter_email IS NOT NULL OR submitter_phone IS NOT NULL
    )
);

-- Indexes for common access patterns
CREATE INDEX idx_inbox_status_submitted ON inbox_messages(status, submitted_at DESC);
CREATE INDEX idx_inbox_category_submitted ON inbox_messages(category, submitted_at DESC);
CREATE INDEX idx_inbox_service_category ON inbox_messages(service_category, submitted_at DESC)
    WHERE service_category IS NOT NULL;
CREATE INDEX idx_inbox_testimonial_approved ON inbox_messages(is_testimonial_approved, submitted_at DESC)
    WHERE is_testimonial_approved = TRUE;
CREATE INDEX idx_inbox_unread ON inbox_messages(submitted_at DESC)
    WHERE status = 'new';

CREATE TRIGGER trg_inbox_updated_at BEFORE UPDATE ON inbox_messages
    FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

COMMIT;
