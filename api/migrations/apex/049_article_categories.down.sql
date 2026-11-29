BEGIN;
UPDATE articles SET category_id = NULL WHERE category_id IN (SELECT category_id FROM article_categories WHERE slug IN ('press-release', 'article', 'research', 'policy-brief'));
DELETE FROM article_categories WHERE slug IN ('press-release', 'article', 'research', 'policy-brief');
COMMIT;
