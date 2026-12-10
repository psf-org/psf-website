-- GUIDE-029: self-registration for events (GBF, NBF, forums…). Settings live in events.metadata.registration
-- ({"mode": "none|external|self", "fields": [up to 3 extra labels], "open": true}).
BEGIN;
CREATE TABLE IF NOT EXISTS event_registrations (
    registration_id BIGSERIAL PRIMARY KEY,
    event_id        BIGINT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
    full_name       VARCHAR(150) NOT NULL,
    phone           VARCHAR(40)  NOT NULL,
    email           VARCHAR(200),
    company         VARCHAR(200) NOT NULL,
    address         VARCHAR(250),
    extra           JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_hash         VARCHAR(64),
    status          VARCHAR(20) NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'attended', 'cancelled')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_event_registrations_event ON event_registrations (event_id, created_at DESC);
-- one registration per phone number per event
CREATE UNIQUE INDEX IF NOT EXISTS uq_event_registrations_phone ON event_registrations (event_id, phone);
COMMIT;
