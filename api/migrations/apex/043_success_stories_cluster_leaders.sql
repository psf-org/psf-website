BEGIN;

CREATE TABLE IF NOT EXISTS success_stories (
  story_id bigserial PRIMARY KEY,
  slug varchar(120) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title_en varchar(200) NOT NULL,
  title_rw varchar(200),
  title_fr varchar(200),
  person_name varchar(150) NOT NULL,
  person_role varchar(150),
  organization varchar(200) NOT NULL,
  location varchar(120),
  cluster_code varchar(20),
  quote_en text NOT NULL,
  quote_rw text,
  quote_fr text,
  story_en text NOT NULL DEFAULT '',
  story_rw text,
  story_fr text,
  impact jsonb NOT NULL DEFAULT '[]'::jsonb,
  cover_image_path varchar(500),
  person_photo_path varchar(500),
  video_url varchar(300),
  status varchar(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  is_featured boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  view_count integer NOT NULL DEFAULT 0,
  created_by_user_id bigint,
  created_by_name_cached varchar(300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_story_published CHECK (status <> 'published' OR published_at IS NOT NULL),
  CONSTRAINT chk_story_impact CHECK (jsonb_typeof(impact) = 'array')
);
CREATE INDEX IF NOT EXISTS idx_stories_public ON success_stories (is_featured DESC, published_at DESC) WHERE status = 'published';

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_timestamp_success_stories') THEN
    CREATE TRIGGER set_timestamp_success_stories BEFORE UPDATE ON success_stories FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
  END IF;
END $$;

ALTER TABLE cluster_leaders ALTER COLUMN staff_user_id DROP NOT NULL;
ALTER TABLE cluster_leaders ADD COLUMN IF NOT EXISTS organization varchar(200);

COMMIT;
