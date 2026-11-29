BEGIN;

ALTER TABLE ai_inquiries ADD COLUMN IF NOT EXISTS auto_answer text;
ALTER TABLE ai_inquiries ADD COLUMN IF NOT EXISTS answer_source varchar(12);
ALTER TABLE ai_inquiries ADD COLUMN IF NOT EXISTS confidence real;
ALTER TABLE ai_inquiries ADD COLUMN IF NOT EXISTS topic varchar(30);
ALTER TABLE ai_inquiries ADD COLUMN IF NOT EXISTS is_reusable boolean NOT NULL DEFAULT false;
ALTER TABLE ai_inquiries ADD COLUMN IF NOT EXISTS answered_by_user_id bigint;
ALTER TABLE ai_inquiries ADD COLUMN IF NOT EXISTS answered_by_name_cached varchar(300);
CREATE INDEX IF NOT EXISTS idx_ai_inquiries_reusable ON ai_inquiries (answered_at DESC) WHERE is_reusable;

CREATE TABLE IF NOT EXISTS posters (
  poster_id bigserial PRIMARY KEY,
  slug varchar(120) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  kicker varchar(80) NOT NULL DEFAULT '',
  title varchar(120) NOT NULL,
  subtitle varchar(240) NOT NULL DEFAULT '',
  date_text varchar(120) NOT NULL DEFAULT '',
  venue varchar(160) NOT NULL DEFAULT '',
  contact_text varchar(200) NOT NULL DEFAULT '',
  cta_text varchar(60) NOT NULL DEFAULT '',
  cta_url varchar(300) NOT NULL DEFAULT '',
  theme varchar(10) NOT NULL DEFAULT 'green' CHECK (theme IN ('green','deep','orange','night','sand')),
  layout varchar(10) NOT NULL DEFAULT 'bold' CHECK (layout IN ('bold','split','minimal')),
  image_path varchar(500),
  event_id bigint,
  is_published boolean NOT NULL DEFAULT false,
  download_count integer NOT NULL DEFAULT 0,
  created_by_user_id bigint,
  created_by_name_cached varchar(300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_posters_public ON posters (updated_at DESC) WHERE is_published;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_timestamp_posters') THEN
    CREATE TRIGGER set_timestamp_posters BEFORE UPDATE ON posters FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
  END IF;
END $$;

COMMIT;
