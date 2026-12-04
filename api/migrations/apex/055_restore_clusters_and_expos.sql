-- 055_restore_clusters_and_expos.sql (psf_apex)
-- GUIDE-026U. Safe to run on any copy of the data: it only ADDS what is missing and fills EMPTY texts.
--   1. the 5 PSF clusters (some copies had lost them: the cluster pages and Dashboard → Clusters were empty)
--   2. their page texts (054 could not fill clusters that did not exist)
--   3. the expo series, and one 2026 edition per provincial expo + Kigali (RITF) when that series has none:
--      the 4 provincial expos and RITF are shown as held, the Rubavu Beach Expo as coming. Dates and venues are
--      placeholders to correct in Dashboard → Events (description says so). 2026 drafts of these series are published.
BEGIN;

-- 1. clusters -------------------------------------------------------------------------------------------------------
INSERT INTO clusters (cluster_code, slug, name_en, name_rw, name_fr, tagline_en, description_en, status, display_order, metadata)
SELECT v.code, v.slug, v.name_en, v.name_rw, v.name_fr, v.tagline, v.descr, 'active', v.ord, v.meta::jsonb
FROM (VALUES
  ('AGRI', 'agriculture', 'Agriculture and Livestock Cluster', 'Cluster y''Ubuhinzi n''Ubworozi', 'Cluster Agriculture et Élevage',
   'One platform for agriculture and livestock businesses',
   'The PSF Agriculture and Livestock Cluster coordinates, represents and advocates for private sector actors in Rwanda''s agriculture and livestock sub-sectors.',
   1, '{"color_accent": "#16a34a"}'),
  ('INDUSTRY', 'industry', 'Industry Cluster', 'Cluster y''Inganda', 'Cluster de l''Industrie',
   'Strengthening manufacturing, mining and Made in Rwanda',
   'The PSF Industry Cluster represents and promotes the interests of Rwanda''s industrial sector, with a focus on manufacturing, mining and related industries.',
   2, '{"color_accent": "#0ea5e9"}'),
  ('SERVICE', 'service', 'Service Cluster', 'Cluster y''Iserivisi', 'Cluster des Services',
   'The voice of Rwanda''s service businesses',
   'The PSF Service Cluster represents businesses that deliver services, from tourism and hospitality to finance, ICT, transport, professional services, education and health.',
   3, '{"color_accent": "#8b5cf6"}'),
  ('TRADE', 'trade', 'Trade Cluster', 'Cluster y''Ubucuruzi', 'Cluster du Commerce',
   'Your gateway to business opportunities and new markets',
   'The PSF Trade Cluster connects traders, exporters, importers, manufacturers and service providers with business opportunities, trade facilitation and market expansion.',
   4, '{"color_accent": "#f97316"}'),
  ('SPECIALIZED', 'specialized', 'Specialized Cluster', 'Cluster yihariye', 'Cluster Spécialisé',
   'Women, youth and entrepreneurs with disabilities',
   'The PSF Specialized Cluster (PSF-SC) is a cross-cutting cluster and umbrella organisation for special groups of entrepreneurs: women, youth and persons with disabilities.',
   5, '{"color_accent": "#ec4899", "website_url": "https://psf-sc.com/"}')
) AS v(code, slug, name_en, name_rw, name_fr, tagline, descr, ord, meta)
WHERE NOT EXISTS (SELECT 1 FROM clusters c WHERE c.cluster_code = v.code OR c.slug = v.slug);

-- a cluster that exists but was archived comes back
UPDATE clusters SET status = 'active' WHERE cluster_code IN ('AGRI', 'INDUSTRY', 'SERVICE', 'TRADE', 'SPECIALIZED') AND status <> 'active';

-- 2. page texts (only where still empty) ------------------------------------------------------------------------------
UPDATE clusters SET content_en = $md$## PSF Industry Cluster

The PSF Industry Cluster represents and promotes the interests of Rwanda's industrial sector, with a focus on strengthening **manufacturing, mining and other related industries**. The Cluster works to create an enabling business environment through policy advocacy, public-private dialogue, strategic partnerships, capacity building, and initiatives that enhance industrial competitiveness, production, productivity, investment and export development.

## 15 industry associations, one voice

The Cluster brings together **15 industry associations** representing different segments of the industrial sector. Through these associations, it engages government institutions and other stakeholders to:

- address industry challenges;
- promote local production and advance the **Made in Rwanda** agenda;
- encourage value addition;
- support the sustainable growth and transformation of Rwanda's industrial sector.
$md$ WHERE cluster_code = 'INDUSTRY' AND COALESCE(content_en, '') = '';

UPDATE clusters SET content_en = $md$## Trade Cluster E-Directory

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
$md$ WHERE cluster_code = 'TRADE' AND COALESCE(content_en, '') = '';

UPDATE clusters SET content_en = $md$## Agriculture and Livestock Cluster

The Private Sector Federation (PSF) Agriculture and Livestock Cluster serves as the **primary platform for coordinating, representing and advocating** for private sector actors in the agriculture and livestock sub-sectors in Rwanda.

The cluster brings together **associations, cooperatives, agribusinesses and other stakeholders** to foster collaboration, policy dialogue and collective action in support of Rwanda's agricultural transformation agenda.
$md$ WHERE cluster_code = 'AGRI' AND COALESCE(content_en, '') = '';

UPDATE clusters SET content_en = $md$## PSF Service Cluster

The PSF Service Cluster represents and promotes the interests of Rwanda's **service sector**, the largest contributor to the economy and to jobs. It brings together associations of businesses in areas such as tourism and hospitality, financial services, ICT, transport and logistics, professional services, education, health and real estate.

## What the Cluster does

- **Advocacy**: carries members' concerns into public-private dialogue and policy reform, so that regulation, taxes and procedures support service businesses.
- **Quality and standards**: encourages professional standards, skills and certification so that Rwandan services compete regionally and internationally.
- **Market access**: links members to opportunities in Rwanda, the EAC, the AfCFTA and beyond, including trade fairs, missions and B2B meetings.
- **Capacity building**: training, information and advisory support for associations and their members.
- **Partnerships**: works with government institutions, development partners and the other PSF clusters on initiatives that grow the sector.

## Who can join?

Service businesses and their associations, from start-ups and SMEs to large companies, are welcome through their sector association or directly through PSF membership.
$md$ WHERE cluster_code = 'SERVICE' AND COALESCE(content_en, '') = '';

UPDATE clusters SET content_en = $md$## PSF Specialized Cluster (PSF-SC)

The PSF Specialized Cluster is a **cross-cutting cluster and umbrella organisation** for special groups of entrepreneurs within the Private Sector Federation. It strengthens, supports and promotes businesses, cooperatives and associations of **women, youth and persons with disabilities**, across all business sectors.

## What the Cluster does

- **Advocacy**: pushes for inclusive policy reforms that open opportunities to women, youth and entrepreneurs with disabilities.
- **Capacity building**: training and support for members and their associations.
- **Networks**: builds networks among member associations, cooperatives and businesses.
- **Services**: access to markets, to capital and to other opportunities through networking and partnerships, including support for members to obtain **quality certification marks** and sell in local, regional and international markets.

Visit the Specialized Cluster website for its programmes, news and membership.
$md$ WHERE cluster_code = 'SPECIALIZED' AND COALESCE(content_en, '') = '';

UPDATE clusters SET metadata = metadata || '{"website_url": "https://psf-sc.com/"}'::jsonb
WHERE cluster_code = 'SPECIALIZED' AND COALESCE(metadata->>'website_url', '') = '';

-- 3. expo series + 2026 editions ---------------------------------------------------------------------------------------
INSERT INTO event_series (series_key, name, short_name, kind, description_en, usual_months, usual_venue, usual_weeks, display_order)
VALUES
  ('ritf-expo', 'Rwanda International Trade Fair', 'RITF Expo', 'exhibition',
   'The largest trade fair in Rwanda, organised by PSF every year since 1998: local and international exhibitors, B2B and B2G meetings.',
   'late July to mid August', 'PSF Expo Ground, Gikondo, Kigali', 3, 10),
  ('southern-expo', 'Southern Province Expo', 'Southern Expo', 'exhibition', 'Provincial trade exhibition of the Southern Province.', 'June to July', NULL, 3, 20),
  ('northern-expo', 'Northern Province Expo', 'Northern Expo', 'exhibition', 'Provincial trade exhibition of the Northern Province, held in Musanze.', 'August', 'Musanze', 3, 30),
  ('eastern-expo', 'Eastern Province Expo', 'Eastern Expo', 'exhibition', 'Provincial trade exhibition of the Eastern Province.', 'August', NULL, 3, 40),
  ('western-expo', 'Western Province Expo (Rubavu Beach Expo)', 'Western Expo', 'exhibition',
   'Provincial trade exhibition of the Western Province, on the shore of Lake Kivu.', NULL, NULL, NULL, 45)
ON CONFLICT (series_key) DO NOTHING;

INSERT INTO events (slug, title_en, description_en, starts_at, ends_at, is_all_day, status, published_at, author_user_id,
                    event_type, series, province, district, venue, location_name, is_public_visible, is_publicly_visible, metadata)
SELECT v.slug, v.title, d.descr, v.s::timestamptz, v.e::timestamptz, true, 'published', now(), 1,
       v.etype, v.series, v.province, v.district, v.venue, v.venue, true, true, '{"placeholder": true}'::jsonb
FROM (VALUES
  ('ritf-expo-2026', 'Rwanda International Trade Fair 2026', 'ritf-expo', 'ritf_expo', 'Kigali City', 'Kicukiro', 'PSF Expo Ground, Gikondo',
   '2026-07-27 09:00+02', '2026-08-17 22:00+02'),
  ('southern-province-expo-2026', 'Southern Province Expo 2026', 'southern-expo', 'exhibition', 'Southern', 'Huye', 'Huye',
   '2026-06-14 09:00+02', '2026-06-28 20:00+02'),
  ('eastern-province-expo-2026', 'Eastern Province Expo 2026', 'eastern-expo', 'exhibition', 'Eastern', 'Rwamagana', 'Rwamagana',
   '2026-07-31 09:00+02', '2026-08-14 20:00+02'),
  ('northern-province-expo-2026', 'Northern Province Expo 2026', 'northern-expo', 'exhibition', 'Northern', 'Musanze', 'Musanze',
   '2026-08-21 09:00+02', '2026-09-04 20:00+02'),
  ('rubavu-beach-expo-2026', 'Rubavu Beach Expo 2026', 'western-expo', 'exhibition', 'Western', 'Rubavu', 'Rubavu public beach, Lake Kivu',
   '2026-12-19 09:00+02', '2027-01-03 22:00+02')
) AS v(slug, title, series, etype, province, district, venue, s, e)
CROSS JOIN LATERAL (SELECT 'Dates and venue are being confirmed with the provincial PSF office and will be updated here. Exhibitors and visitors are welcome: contact PSF on toll-free 2233.' AS descr) d
WHERE NOT EXISTS (SELECT 1 FROM events x WHERE x.series = v.series AND extract(year FROM x.starts_at) = 2026)
  AND NOT EXISTS (SELECT 1 FROM events x WHERE x.slug = v.slug);

-- 2026 drafts of the 5 expo series become visible (GUIDE-026U: show them, details are updated as they come)
UPDATE events SET status = 'published', published_at = COALESCE(published_at, now()), is_publicly_visible = true
WHERE series IN ('ritf-expo', 'southern-expo', 'northern-expo', 'eastern-expo', 'western-expo')
  AND extract(year FROM starts_at) = 2026 AND status = 'draft';

COMMIT;
