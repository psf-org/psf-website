-- 061 (GUIDE-031-Fix3): picture posters among the highlights (portrait pictures people can share to their WhatsApp
-- status: this week's event, a programme launch like Quitus online…), each with an optional "Learn more" link
-- (a page of this site such as /services/recommendation, or an https:// address).
ALTER TABLE highlights DROP CONSTRAINT IF EXISTS highlights_kind_check;
DO $$ BEGIN
  ALTER TABLE highlights ADD CONSTRAINT highlights_kind_check CHECK (kind IN ('video', 'social', 'poster'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE highlights ADD COLUMN IF NOT EXISTS link_url varchar(500);
DO $$ BEGIN
  ALTER TABLE highlights ADD CONSTRAINT highlights_link_url_check
    CHECK (link_url IS NULL OR link_url ~ '^(https://[^\s<>"'']+|/([A-Za-z0-9_.#?=&%-][A-Za-z0-9_./#?=&%-]*)?)$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE highlights ADD CONSTRAINT highlights_poster_has_picture CHECK (kind <> 'poster' OR poster_path IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
