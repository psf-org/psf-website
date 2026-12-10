-- 057 (GUIDE-029 SMS-Leader-Fix): "date / details to be confirmed" left switched on after the real dates were given.
--   * an event that is already over: its dates are known → date_tbc off, placeholder off
--   * a seeded placeholder edition whose text or venue was written since → placeholder off
-- The API also hides both on past events and switches date_tbc off when new dates are saved.
UPDATE events SET date_tbc = false
 WHERE date_tbc AND coalesce(ends_at, starts_at) < now();

UPDATE events SET metadata = metadata - 'placeholder'
 WHERE metadata ? 'placeholder'
   AND (coalesce(ends_at, starts_at) < now()
        OR (description_en IS NOT NULL AND description_en NOT LIKE 'Dates and venue are being confirmed%'));
