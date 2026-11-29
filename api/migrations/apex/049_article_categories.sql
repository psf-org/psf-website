-- 049_article_categories.sql (psf_apex)
-- The four categories the public Publications page filters on (it had none, so the editor showed "-None-").
-- Articles without a category become "Articles". Rerun-safe; names are editable later in the database.
BEGIN;
INSERT INTO article_categories (slug, name_en, name_fr, name_rw, description_en, display_order) VALUES
 ('press-release', 'Press releases', 'Communiqués de presse', 'Amatangazo', 'Official statements and announcements from PSF.', 10),
 ('article', 'Articles', 'Articles', 'Inkuru', 'News and stories about PSF, its members and events.', 20),
 ('research', 'Research', 'Recherche', 'Ubushakashatsi', 'Studies, surveys and reports by PSF and its partners.', 30),
 ('policy-brief', 'Policy briefs', 'Notes de politique', 'Inyandiko za politiki', 'PSF positions and recommendations on laws and policies.', 40)
ON CONFLICT (slug) DO NOTHING;
UPDATE articles SET category_id = (SELECT category_id FROM article_categories WHERE slug = 'article')
WHERE category_id IS NULL;
COMMIT;
