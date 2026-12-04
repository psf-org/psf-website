-- 054_cluster_pages.sql (psf_apex)
-- GUIDE-026: page text for the 5 clusters (fills only pages that are still empty: nothing typed in the dashboard is
-- overwritten), the Specialized Cluster website, and the feedback table for exhibitions (expo_feedback).
BEGIN;

UPDATE clusters SET
  tagline_en = COALESCE(NULLIF(tagline_en, ''), 'Strengthening manufacturing, mining and Made in Rwanda'),
  description_en = 'The PSF Industry Cluster represents and promotes the interests of Rwanda''s industrial sector, with a focus on manufacturing, mining and related industries.',
  content_en = $md$## PSF Industry Cluster

The PSF Industry Cluster represents and promotes the interests of Rwanda's industrial sector, with a focus on strengthening **manufacturing, mining and other related industries**. The Cluster works to create an enabling business environment through policy advocacy, public-private dialogue, strategic partnerships, capacity building, and initiatives that enhance industrial competitiveness, production, productivity, investment and export development.

## 15 industry associations, one voice

The Cluster brings together **15 industry associations** representing different segments of the industrial sector. Through these associations, it engages government institutions and other stakeholders to:

- address industry challenges;
- promote local production and advance the **Made in Rwanda** agenda;
- encourage value addition;
- support the sustainable growth and transformation of Rwanda's industrial sector.
$md$
WHERE slug = 'industry' AND COALESCE(content_en, '') = '';

UPDATE clusters SET
  tagline_en = COALESCE(NULLIF(tagline_en, ''), 'Your gateway to business opportunities and new markets'),
  description_en = 'The PSF Trade Cluster connects traders, exporters, importers, manufacturers and service providers with business opportunities, trade facilitation and market expansion.',
  content_en = $md$## Trade Cluster E-Directory

Welcome to the PSF Trade Cluster E-Directory, your gateway to **business opportunities, trade facilitation and market expansion**.

As part of the Private Sector Federation (PSF) Trade Cluster, this platform is designed to connect businesses, enhance visibility and provide valuable trade insights. Whether you are a trader, exporter, importer, manufacturer or service provider, the e-directory is your resource for networking, market intelligence and business growth.

## What we offer

- **Business Directory**: find and connect with verified businesses in Rwanda and beyond.
- **B2B, B2C and B2G matchmaking**: access strategic business partnerships and trade opportunities.
- **Trade insights**: stay informed on industry trends, policies and trade regulations.
- **Financing and investment linkages**: explore funding options, trade finance solutions and investor matchmaking.
- **Digital trade and e-commerce support**: expand your business through online sales and digital tools.
- **Capacity building**: access workshops and trade advisory services to boost your business.

## Who can join?

- Local and international businesses seeking trade opportunities.
- Exporters and importers looking for new markets.
- SMEs, start-ups and large enterprises aiming for growth.
- Financial institutions, investors and policymakers supporting trade development.

**Join us today and take your business to the next level!**
$md$
WHERE slug = 'trade' AND COALESCE(content_en, '') = '';

UPDATE clusters SET
  tagline_en = COALESCE(NULLIF(tagline_en, ''), 'One platform for agriculture and livestock businesses'),
  description_en = 'The PSF Agriculture and Livestock Cluster coordinates, represents and advocates for private sector actors in Rwanda''s agriculture and livestock sub-sectors.',
  content_en = $md$## Agriculture and Livestock Cluster

The Private Sector Federation (PSF) Agriculture and Livestock Cluster serves as the **primary platform for coordinating, representing and advocating** for private sector actors in the agriculture and livestock sub-sectors in Rwanda.

The cluster brings together **associations, cooperatives, agribusinesses and other stakeholders** to foster collaboration, policy dialogue and collective action in support of Rwanda's agricultural transformation agenda.
$md$
WHERE slug = 'agriculture' AND COALESCE(content_en, '') = '';

-- Draft for review (GUIDE-026: "draft yours, I will polish it").
UPDATE clusters SET
  tagline_en = COALESCE(NULLIF(tagline_en, ''), 'The voice of Rwanda''s service businesses'),
  description_en = 'The PSF Service Cluster represents businesses that deliver services, from tourism and hospitality to finance, ICT, transport, professional services, education and health, and speaks for them in policy dialogue.',
  content_en = $md$## PSF Service Cluster

The PSF Service Cluster represents and promotes the interests of Rwanda's **service sector**, the largest contributor to the economy and to jobs. It brings together associations of businesses in areas such as tourism and hospitality, financial services, ICT, transport and logistics, professional services, education, health and real estate.

## What the Cluster does

- **Advocacy**: carries members' concerns into public-private dialogue and policy reform, so that regulation, taxes and procedures support service businesses.
- **Quality and standards**: encourages professional standards, skills and certification so that Rwandan services compete regionally and internationally.
- **Market access**: links members to opportunities in Rwanda, the EAC, the AfCFTA and beyond, including trade fairs, missions and B2B meetings.
- **Capacity building**: training, information and advisory support for associations and their members.
- **Partnerships**: works with government institutions, development partners and the other PSF clusters on initiatives that grow the sector.

## Who can join?

Service businesses and their associations, from start-ups and SMEs to large companies, are welcome through their sector association or directly through PSF membership.
$md$
WHERE slug = 'service' AND COALESCE(content_en, '') = '';

UPDATE clusters SET
  tagline_en = COALESCE(NULLIF(tagline_en, ''), 'Women, youth and entrepreneurs with disabilities'),
  description_en = 'The PSF Specialized Cluster (PSF-SC) is a cross-cutting cluster and umbrella organisation for special groups of entrepreneurs: women, youth and persons with disabilities.',
  content_en = $md$## PSF Specialized Cluster (PSF-SC)

The PSF Specialized Cluster is a **cross-cutting cluster and umbrella organisation** for special groups of entrepreneurs within the Private Sector Federation. It strengthens, supports and promotes businesses, cooperatives and associations of **women, youth and persons with disabilities**, across all business sectors.

## What the Cluster does

- **Advocacy**: pushes for inclusive policy reforms that open opportunities to women, youth and entrepreneurs with disabilities.
- **Capacity building**: training and support for members and their associations.
- **Networks**: builds networks among member associations, cooperatives and businesses.
- **Services**: access to markets, to capital and to other opportunities through networking and partnerships, including support for members to obtain **quality certification marks** and sell in local, regional and international markets.

Visit the Specialized Cluster website for its programmes, news and membership.
$md$
WHERE slug = 'specialized' AND COALESCE(content_en, '') = '';

UPDATE clusters SET metadata = metadata || '{"website_url": "https://psf-sc.com/"}'::jsonb
WHERE slug = 'specialized' AND COALESCE(metadata->>'website_url', '') = '';

-- Exhibition feedback from visitors (ongoing and upcoming expos), read in Dashboard → Exhibition feedback.
CREATE TABLE IF NOT EXISTS expo_feedback (
  feedback_id   bigserial PRIMARY KEY,
  event_id      bigint NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
  kind          varchar(20) NOT NULL DEFAULT 'idea'
                CHECK (kind IN ('idea', 'praise', 'problem', 'question', 'exhibitor')),
  rating        smallint CHECK (rating BETWEEN 1 AND 5),
  message       text NOT NULL CHECK (length(message) BETWEEN 5 AND 3000),
  name          varchar(150),
  email         varchar(200),
  phone         varchar(40),
  organization  varchar(200),
  role          varchar(20) NOT NULL DEFAULT 'visitor' CHECK (role IN ('visitor', 'exhibitor', 'partner', 'other')),
  status        varchar(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'done', 'spam')),
  staff_note    text,
  ip_hash       varchar(64),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_expo_feedback_event ON expo_feedback (event_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_expo_feedback_status ON expo_feedback (status) WHERE status = 'new';

COMMIT;
