-- 058 (GUIDE-031-Fix2): one rule for "is this event over?", used by the lists, registration and feedback.
-- An event runs until the end of its last day in Kigali (its end date, or its start date when there is none),
-- or until the end of the last day of its programme (metadata.programme[].date) if that is later.
-- Before: an event with no end date counted as over at its start time, so a running expo said "This event has ended".
-- Bad programme dates are skipped, never an error. Read-only function: no data changes.
CREATE OR REPLACE FUNCTION psf_event_end(s timestamptz, e timestamptz, meta jsonb)
RETURNS timestamptz LANGUAGE plpgsql STABLE AS $$
DECLARE
  last_day date := (greatest(coalesce(e, s), s) AT TIME ZONE 'Africa/Kigali')::date;
  item jsonb;
  d date;
BEGIN
  IF meta IS NOT NULL AND jsonb_typeof(meta -> 'programme') = 'array' THEN
    FOR item IN SELECT * FROM jsonb_array_elements(meta -> 'programme') LOOP
      BEGIN
        d := (item ->> 'date')::date;
        IF d > last_day AND d < last_day + 400 THEN last_day := d; END IF;
      EXCEPTION WHEN others THEN NULL;  -- not a date: ignore this line
      END;
    END LOOP;
  END IF;
  RETURN ((last_day + 1)::timestamp AT TIME ZONE 'Africa/Kigali') - interval '1 second';
END $$;

COMMENT ON FUNCTION psf_event_end(timestamptz, timestamptz, jsonb) IS
  'GUIDE-031-Fix2: when an event is over (end of its last day or of its programme, Kigali time)';
