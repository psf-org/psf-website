-- GUIDE-029: Senior Management order: the Head of IT sits in the first row, not alone on the last line.
BEGIN;
UPDATE positions SET metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{leadership_order}', to_jsonb(v.o))
FROM (VALUES ('PS04', 1), ('PS102', 2), ('PS19', 3), ('PS30', 4), ('PS22', 5), ('PS33', 6)) AS v(code, o)
WHERE positions.position_code = v.code AND positions.metadata->>'leadership_tier' = 'senior';
COMMIT;
