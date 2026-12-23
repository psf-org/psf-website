-- 060 (GUIDE-031-Fix2): Highlights: short videos (reels) uploaded by PSF, and links to PSF posts on social media.
--   kind video   video_path (720p H.264 MP4 made by the API) + poster_path; processing → ready | failed
--   kind social  source_url on instagram / tiktok / youtube / x / facebook / whatsapp (+ optional poster)
-- site_settings holds small settings edited in the dashboard (here: the social links, WhatsApp channel included).
CREATE TABLE IF NOT EXISTS highlights (
  highlight_id   bigserial PRIMARY KEY,
  kind           varchar(10)  NOT NULL CHECK (kind IN ('video', 'social')),
  title_en       varchar(140) NOT NULL CHECK (length(btrim(title_en)) >= 2),
  title_fr       varchar(140),
  caption_en     varchar(400),
  caption_fr     varchar(400),
  platform       varchar(12)  NOT NULL DEFAULT 'psf'
                 CHECK (platform IN ('psf', 'instagram', 'tiktok', 'youtube', 'x', 'facebook', 'whatsapp')),
  source_url     varchar(500) CHECK (source_url IS NULL OR source_url ~ '^https://[^\s<>"'']+$'),
  video_path     varchar(300) CHECK (video_path IS NULL OR video_path ~ '^/uploads/highlights/[A-Za-z0-9_./-]+\.mp4$'),
  poster_path    varchar(300) CHECK (poster_path IS NULL OR poster_path ~ '^/uploads/highlights/[A-Za-z0-9_./-]+\.(webp|jpg)$'),
  duration_s     numeric(5, 1) CHECK (duration_s IS NULL OR (duration_s > 0 AND duration_s <= 61)),
  width          integer CHECK (width IS NULL OR width BETWEEN 16 AND 4096),
  height         integer CHECK (height IS NULL OR height BETWEEN 16 AND 4096),
  size_bytes     bigint  CHECK (size_bytes IS NULL OR size_bytes >= 0),
  original_bytes bigint  CHECK (original_bytes IS NULL OR original_bytes >= 0),
  look           varchar(10) NOT NULL DEFAULT 'original' CHECK (look IN ('original', 'bright', 'clean', 'bw')),
  processing     varchar(12) NOT NULL DEFAULT 'ready' CHECK (processing IN ('processing', 'ready', 'failed')),
  processing_note varchar(300),
  status         varchar(12) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_trending    boolean NOT NULL DEFAULT false,
  sort_order     integer NOT NULL DEFAULT 0,
  event_id       bigint REFERENCES events(event_id) ON DELETE SET NULL,
  views          bigint NOT NULL DEFAULT 0 CHECK (views >= 0),
  published_at   timestamptz,
  created_by     bigint,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT highlights_video_has_file CHECK (kind <> 'video' OR processing <> 'ready' OR video_path IS NOT NULL),
  CONSTRAINT highlights_social_has_url CHECK (kind <> 'social' OR source_url IS NOT NULL),
  CONSTRAINT highlights_published_ready CHECK (status <> 'published' OR (processing = 'ready' AND published_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_highlights_public ON highlights (sort_order, published_at DESC) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_highlights_event ON highlights (event_id) WHERE event_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS site_settings (
  key        varchar(60) PRIMARY KEY CHECK (key ~ '^[a-z][a-z0-9_.]*$'),
  value      jsonb NOT NULL CHECK (jsonb_typeof(value) = 'object'),
  updated_by bigint,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO site_settings (key, value) VALUES ('social', jsonb_build_object(
  'instagram', 'https://instagram.com/psf_rwanda',
  'x', 'https://twitter.com/PSF_Rwanda',
  'youtube', 'https://youtube.com/@PSFRwanda',
  'facebook', 'https://facebook.com/PSFRwanda',
  'linkedin', 'https://linkedin.com/company/private-sector-federation-rwanda',
  'tiktok', '', 'whatsapp', ''))
ON CONFLICT (key) DO NOTHING;
