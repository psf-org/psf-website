\set ON_ERROR_STOP 1
BEGIN;
INSERT INTO public.articles (slug, title_en, excerpt_en, body_en, featured_image_path, status, published_at, author_user_id, author_name_cached, category_id, tags, is_public_visible, created_at)
SELECT l.slug, l.title_en, l.excerpt_en, l.body_en, regexp_replace(l.featured_image_path, '^(https?://[^/]+)?/?(api/)?(uploads/)?', ''), l.status, l.published_at, l.author_user_id, l.author_name_cached, NULL, l.tags, l.is_public_visible, l.created_at
FROM legacy_apex.articles l
ON CONFLICT (slug) DO NOTHING;
SELECT setval(pg_get_serial_sequence('public.articles', 'article_id'), (SELECT COALESCE(max(article_id), 1) FROM public.articles));
COMMIT;
