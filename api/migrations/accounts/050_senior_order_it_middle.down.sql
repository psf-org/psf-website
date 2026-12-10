BEGIN;
UPDATE positions SET metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{leadership_order}', to_jsonb(v.o))
FROM (VALUES ('PS04', 1), ('PS19', 2), ('PS30', 3), ('PS22', 4), ('PS33', 5), ('PS102', 6)) AS v(code, o)
WHERE positions.position_code = v.code;
COMMIT;
