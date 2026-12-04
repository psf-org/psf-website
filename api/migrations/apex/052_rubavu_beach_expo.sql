-- 052_rubavu_beach_expo.sql (psf_apex)
-- GUIDE-023: the Western Province Expo is the "Rubavu Beach Expo" (not Kigali). Names only; dates are set by Gad in
-- Dashboard > Events. Does nothing where the rows do not exist.
BEGIN;
UPDATE event_series SET name = 'Western Province Expo (Rubavu Beach Expo)', updated_at = now()
WHERE series_key = 'western-expo' AND name <> 'Western Province Expo (Rubavu Beach Expo)';
UPDATE events SET title_en = replace(title_en, 'Kigali Beach Expo', 'Rubavu Beach Expo'), updated_at = now()
WHERE title_en LIKE '%Kigali Beach Expo%';
COMMIT;
