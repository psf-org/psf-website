DELETE FROM highlights WHERE kind = 'poster';
ALTER TABLE highlights DROP CONSTRAINT IF EXISTS highlights_poster_has_picture, DROP CONSTRAINT IF EXISTS highlights_link_url_check,
  DROP COLUMN IF EXISTS link_url, DROP CONSTRAINT IF EXISTS highlights_kind_check;
ALTER TABLE highlights ADD CONSTRAINT highlights_kind_check CHECK (kind IN ('video', 'social'));
