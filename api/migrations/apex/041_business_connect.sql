BEGIN;

-- ============================================================
-- SECTORS — curated business categories people browse by.
-- Seeded from PSF's clusters; admin can add children.
-- ============================================================
CREATE TABLE IF NOT EXISTS bc_sectors (
  sector_id     SERIAL PRIMARY KEY,
  slug          VARCHAR(80)  NOT NULL UNIQUE,
  name_en       VARCHAR(120) NOT NULL,
  name_rw       VARCHAR(120),
  name_fr       VARCHAR(120),
  cluster       VARCHAR(30)  NOT NULL DEFAULT 'unassigned',
                -- agriculture | trade | industry | service | specialized | unassigned
  icon          VARCHAR(40),
  description_en TEXT,
  display_order INT NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PROFILES — companies / institutions / individuals.
-- Rich enough for a foreign buyer to evaluate at a glance.
-- ============================================================
CREATE TABLE IF NOT EXISTS bc_profiles (
  profile_id       BIGSERIAL PRIMARY KEY,
  slug             VARCHAR(160) NOT NULL UNIQUE,

  -- Identity
  display_name     VARCHAR(300) NOT NULL,
  legal_name       VARCHAR(300),
  profile_type     VARCHAR(20)  NOT NULL DEFAULT 'company',
                   -- company | institution | government | individual | cooperative | startup
  tagline          VARCHAR(300),                 -- one-line pitch
  about_en         TEXT,
  about_rw         TEXT,
  about_fr         TEXT,
  logo_path        VARCHAR(500),
  cover_image_path VARCHAR(500),
  year_founded     INT,
  employee_band    VARCHAR(20),                  -- 1-10 | 11-50 | 51-200 | 200+

  -- Sector
  sector_id        INT REFERENCES bc_sectors(sector_id) ON DELETE SET NULL,
  cluster          VARCHAR(30) NOT NULL DEFAULT 'unassigned',
  tags             JSONB NOT NULL DEFAULT '[]'::jsonb,   -- free keywords for search

  -- The matchmaking substance
  offers_en        TEXT,     -- products/services provided
  seeks_en         TEXT,     -- what they want (buyers, suppliers, investors, partners)
  interests        JSONB NOT NULL DEFAULT '[]'::jsonb,   -- ["distribution","investment","export"]

  -- Location (worldwide-facing)
  country          VARCHAR(100) NOT NULL DEFAULT 'Rwanda',
  province_state    VARCHAR(120),
  city             VARCHAR(120),
  address_line     VARCHAR(300),
  latitude         NUMERIC(10,7),
  longitude        NUMERIC(10,7),

  -- Reach
  website          VARCHAR(300),
  phone            VARCHAR(30)  NOT NULL,
  whatsapp         VARCHAR(30),
  email            VARCHAR(300),
  socials          JSONB NOT NULL DEFAULT '{}'::jsonb,
                   -- {"linkedin":"","twitter":"","instagram":"","facebook":""}

  -- Primary contact person
  contact_name     VARCHAR(200) NOT NULL,
  contact_position VARCHAR(150),
  preferred_language VARCHAR(5) NOT NULL DEFAULT 'en',

  -- Membership / registration
  is_psf_member    BOOLEAN NOT NULL DEFAULT FALSE,
  membership_no    VARCHAR(50),
  tin              VARCHAR(30),

  -- Expo / external sync (fed by Expo MIS later)
  source           VARCHAR(20) NOT NULL DEFAULT 'self_registered',
                   -- self_registered | staff_added | imported | expo_mis
  external_ref     VARCHAR(100),
  is_exhibitor     BOOLEAN NOT NULL DEFAULT FALSE,   -- true during an expo they join
  expo_edition     VARCHAR(40),                      -- e.g. 'ritf-2026'
  stand_no         VARCHAR(30),

  -- Lifecycle
  manage_token     VARCHAR(64) NOT NULL UNIQUE,      -- self-service link (no login)
  status           VARCHAR(20) NOT NULL DEFAULT 'pending',
                   -- pending | verified | rejected | suspended
  is_public_visible  BOOLEAN NOT NULL DEFAULT TRUE,
  open_to_requests   BOOLEAN NOT NULL DEFAULT TRUE,  -- can others ask to meet them?
  is_featured        BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at      TIMESTAMPTZ,
  verified_by_user_id INT,
  verified_by_name_cached VARCHAR(200),

  metadata         JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_bc_profiles_status   ON bc_profiles (status);
CREATE INDEX IF NOT EXISTS ix_bc_profiles_country  ON bc_profiles (country);
CREATE INDEX IF NOT EXISTS ix_bc_profiles_sector   ON bc_profiles (sector_id);
CREATE INDEX IF NOT EXISTS ix_bc_profiles_cluster  ON bc_profiles (cluster);
CREATE INDEX IF NOT EXISTS ix_bc_profiles_type     ON bc_profiles (profile_type);
CREATE INDEX IF NOT EXISTS ix_bc_profiles_exhibitor ON bc_profiles (is_exhibitor);
CREATE INDEX IF NOT EXISTS ix_bc_profiles_external  ON bc_profiles (external_ref);
CREATE INDEX IF NOT EXISTS ix_bc_profiles_featured  ON bc_profiles (is_featured);

-- ============================================================
-- PROFILE PHOTOS — small gallery per profile (product shots etc.)
-- ============================================================
CREATE TABLE IF NOT EXISTS bc_profile_photos (
  photo_id     BIGSERIAL PRIMARY KEY,
  profile_id   BIGINT NOT NULL REFERENCES bc_profiles(profile_id) ON DELETE CASCADE,
  image_path   VARCHAR(500) NOT NULL,
  caption      VARCHAR(300),
  display_order INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_bc_photos_profile ON bc_profile_photos (profile_id, display_order);

-- ============================================================
-- VENUES — where meetings happen (year-round + expo)
-- ============================================================
CREATE TABLE IF NOT EXISTS bc_venues (
  venue_id      SERIAL PRIMARY KEY,
  name          VARCHAR(150) NOT NULL,
  slug          VARCHAR(120) NOT NULL UNIQUE,
  venue_type    VARCHAR(20)  NOT NULL DEFAULT 'psf_office',
                -- psf_office | expo_ground | external | virtual
  address       VARCHAR(300),
  capacity      INT NOT NULL DEFAULT 4,
  open_from     TIME NOT NULL DEFAULT '08:00',
  open_to       TIME NOT NULL DEFAULT '18:00',
  is_bookable   BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  metadata      JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- CONNECTION REQUESTS — A asks to meet B. B must WANT it.
-- Willingness is the whole point: status walks
-- pending -> accepted (B agrees) -> scheduled (PSF grants venue)
-- ============================================================
CREATE TABLE IF NOT EXISTS bc_connection_requests (
  request_id       BIGSERIAL PRIMARY KEY,
  reference_code   VARCHAR(20) NOT NULL UNIQUE,
  requester_id     BIGINT NOT NULL REFERENCES bc_profiles(profile_id) ON DELETE CASCADE,
  target_id        BIGINT NOT NULL REFERENCES bc_profiles(profile_id) ON DELETE CASCADE,
  meeting_kind     VARCHAR(10) NOT NULL DEFAULT 'b2b',   -- b2b | b2g | g2b | g2g
  connect_purpose  VARCHAR(30) NOT NULL DEFAULT 'explore',
                   -- explore | buy | supply | invest | partner | distribute | other
  subject          VARCHAR(200) NOT NULL,
  message          TEXT NOT NULL,                        -- why they want to meet

  proposed_windows JSONB NOT NULL DEFAULT '[]'::jsonb,   -- [{starts_at,ends_at}]
  duration_minutes INT NOT NULL DEFAULT 30,
  mode             VARCHAR(20) NOT NULL DEFAULT 'in_person', -- in_person | virtual
  preferred_venue_id INT REFERENCES bc_venues(venue_id) ON DELETE SET NULL,

  status           VARCHAR(20) NOT NULL DEFAULT 'pending',
                   -- pending | accepted | declined | scheduled | expired | cancelled
  response_token   VARCHAR(64) NOT NULL UNIQUE,          -- B taps this to accept/decline
  responded_at     TIMESTAMPTZ,
  decline_reason   TEXT,
  expires_at       TIMESTAMPTZ,

  metadata         JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT bc_req_not_self CHECK (requester_id <> target_id)
);
CREATE INDEX IF NOT EXISTS ix_bc_req_status    ON bc_connection_requests (status);
CREATE INDEX IF NOT EXISTS ix_bc_req_requester ON bc_connection_requests (requester_id);
CREATE INDEX IF NOT EXISTS ix_bc_req_target    ON bc_connection_requests (target_id);

-- ============================================================
-- MEETINGS — confirmed, venue-granted
-- ============================================================
CREATE TABLE IF NOT EXISTS bc_meetings (
  meeting_id       BIGSERIAL PRIMARY KEY,
  request_id       BIGINT NOT NULL UNIQUE REFERENCES bc_connection_requests(request_id) ON DELETE CASCADE,
  reference_code   VARCHAR(20) NOT NULL UNIQUE,

  venue_id         INT REFERENCES bc_venues(venue_id) ON DELETE SET NULL,
  starts_at        TIMESTAMPTZ NOT NULL,
  ends_at          TIMESTAMPTZ NOT NULL,
  mode             VARCHAR(20) NOT NULL DEFAULT 'in_person',
  meeting_link     VARCHAR(400),

  facilitator_user_id     INT,
  facilitator_name_cached VARCHAR(200),
  approved_by_user_id     INT,
  approved_by_name_cached VARCHAR(200),
  approved_at             TIMESTAMPTZ,

  status           VARCHAR(20) NOT NULL DEFAULT 'scheduled',
                   -- scheduled | checked_in | completed | no_show | cancelled
  checked_in_at    TIMESTAMPTZ,
  outcome_notes    TEXT,
  outcome_rating   SMALLINT,
  deal_intent      VARCHAR(20),   -- none | discussing | mou | deal_closed

  -- Free now; paid later without migration
  fee_amount       NUMERIC(12,2) NOT NULL DEFAULT 0,
  fee_currency     VARCHAR(3)    NOT NULL DEFAULT 'RWF',
  payment_status   VARCHAR(20)   NOT NULL DEFAULT 'not_required',
  payment_ref      VARCHAR(100),

  metadata         JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT bc_meet_time_order CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS ix_bc_meet_venue_time ON bc_meetings (venue_id, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS ix_bc_meet_status     ON bc_meetings (status);
CREATE INDEX IF NOT EXISTS ix_bc_meet_starts     ON bc_meetings (starts_at);

-- ============================================================
-- FACILITATORS — PSF staff on duty
-- ============================================================
CREATE TABLE IF NOT EXISTS bc_facilitators (
  facilitator_id SERIAL PRIMARY KEY,
  user_id        INT NOT NULL UNIQUE,
  name_cached    VARCHAR(200),
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SEEDS
-- ============================================================
INSERT INTO bc_sectors (slug, name_en, cluster, icon, display_order) VALUES
  ('agribusiness',     'Agri-business & Food',        'agriculture', 'leaf',    1),
  ('manufacturing',    'Manufacturing & Industry',    'industry',    'factory', 2),
  ('trade-retail',     'Trade & Retail',              'trade',       'store',   3),
  ('ict-digital',      'ICT & Digital',               'service',     'cpu',     4),
  ('construction',     'Construction & Real Estate',  'industry',    'building',5),
  ('tourism',          'Tourism & Hospitality',       'service',     'palm',    6),
  ('finance',          'Finance & Insurance',         'service',     'bank',    7),
  ('energy',           'Energy & Environment',        'specialized', 'bolt',    8),
  ('health',           'Health & Pharma',             'service',     'health',  9),
  ('creative',         'Creative & Media',            'service',     'palette', 10),
  ('logistics',        'Transport & Logistics',       'trade',       'truck',   11),
  ('education',        'Education & Training',         'service',     'book',    12),
  ('mining',           'Mining & Materials',          'specialized', 'gem',     13),
  ('crafts',           'Crafts & Handmade',           'specialized', 'scissors',14),
  ('professional',     'Professional Services',       'service',     'briefcase',15),
  ('other',            'Other',                       'unassigned',  'dots',    99)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO bc_venues (name, slug, venue_type, capacity, address, open_from, open_to, display_order) VALUES
  ('Board Room 1',         'board-room-1', 'psf_office',  12, 'PSF Head Office, Kigali', '08:00','18:00',1),
  ('Board Room 2',         'board-room-2', 'psf_office',   8, 'PSF Head Office, Kigali', '08:00','18:00',2),
  ('Meeting Room A',       'meeting-a',    'psf_office',   4, 'PSF Head Office, Kigali', '08:00','18:00',3),
  ('Meeting Room B',       'meeting-b',    'psf_office',   4, 'PSF Head Office, Kigali', '08:00','18:00',4),
  ('Expo Business Lounge', 'expo-lounge',  'expo_ground', 20, 'Gikondo Expo Grounds',    '09:00','19:00',5),
  ('External / Rented',    'external',     'external',    50, 'Assigned per booking',    '06:00','22:00',6),
  ('Online (Virtual)',     'virtual',      'virtual',    999, NULL,                      '00:00','23:59',7)
ON CONFLICT (slug) DO NOTHING;

COMMIT;
