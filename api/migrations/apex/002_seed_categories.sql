-- ============================================================
-- Seed: 5 starter article categories
-- ============================================================
INSERT INTO article_categories (slug, name_en, name_rw, name_fr, description_en, display_order) VALUES
('news',              'News',              'Amakuru',          'Actualités',      'General news and announcements from PSF',       10),
('press-releases',    'Press Releases',    'Itangazo',         'Communiqués de presse', 'Official press releases',                  20),
('member-stories',    'Member Stories',    'Inkuru z''abanyamuryango', 'Histoires des membres', 'Success stories from PSF member companies', 30),
('policy',            'Policy & Advocacy', 'Politiki n''ubuvugizi', 'Politique et plaidoyer', 'Policy positions and advocacy work',  40),
('events-reports',    'Event Reports',     'Raporo y''ibikorwa', 'Rapports d''événements', 'Reports and outcomes from PSF events',  50)
ON CONFLICT (slug) DO NOTHING;
