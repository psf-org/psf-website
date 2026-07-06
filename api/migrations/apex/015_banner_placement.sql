BEGIN;

ALTER TABLE banners ADD COLUMN IF NOT EXISTS placement VARCHAR(40) NOT NULL DEFAULT 'homepage_hero';

CREATE INDEX IF NOT EXISTS idx_banners_placement_active
    ON banners (placement, is_active, display_order);

COMMIT;
