#!/usr/bin/env bash
# PSF VPS knowledge-base snapshot. READ-ONLY: it changes nothing in the databases or apps.
# Run as psfadmin on psf-prod:   bash vps_kb_snapshot.sh
# Database part only:            bash vps_kb_snapshot.sh --db-only
# Output folder: ~/psf-kb  (4 text files, ready to upload to the Claude project)
set -uo pipefail

OUT="${OUT:-$HOME/psf-kb}"
DBHOST="${DBHOST:-127.0.0.1}"
DBPORT="${DBPORT:-5432}"
SITE="${SITE:-/opt/apps/psf-site}"
export PGPASSWORD="${PGPASSWORD:-localdev}"
DB_ONLY=0
[ "${1:-}" = "--db-only" ] && DB_ONLY=1

mkdir -p "$OUT"
NOW="$(date '+%Y-%m-%d %H:%M %Z')"
ACC=(psql -h "$DBHOST" -p "$DBPORT" -U accounts_app -d psf_accounts -X -P pager=off)
APX=(psql -h "$DBHOST" -p "$DBPORT" -U apex_app -d psf_apex -X -P pager=off)
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

section() { printf '\n==================== %s ====================\n' "$1"; }

"${ACC[@]}" -Atc "SELECT 1" >/dev/null || { echo "Cannot connect to psf_accounts as accounts_app"; exit 1; }
"${APX[@]}" -Atc "SELECT 1" >/dev/null || { echo "Cannot connect to psf_apex as apex_app"; exit 1; }

# ---------------------------------------------------------------- 90 SCHEMA
F90="$OUT/PSF-KB-90-DB-SCHEMA.txt"
{
  echo "PSF DB SCHEMA (pg_dump --schema-only) | $NOW"
  section "psf_accounts"
  pg_dump -h "$DBHOST" -p "$DBPORT" -U accounts_app -d psf_accounts --schema-only --no-owner --no-privileges \
    | grep -v -E '^(--|SET |SELECT pg_catalog.set_config)' | sed '/^$/N;/^\n$/D'
  section "psf_apex"
  pg_dump -h "$DBHOST" -p "$DBPORT" -U apex_app -d psf_apex --schema-only --no-owner --no-privileges \
    | grep -v -E '^(--|SET |SELECT pg_catalog.set_config)' | sed '/^$/N;/^\n$/D'
} > "$F90" 2>&1

# ---------------------------------------------------------------- 91 REFERENCE DATA
F91="$OUT/PSF-KB-91-DB-REFERENCE.txt"
{
  echo "PSF DB REFERENCE DATA | $NOW"
  echo "No password hashes, no NID/passport/birthday data are exported."
  "${ACC[@]}" <<'SQL'
\echo '\n== accounts: alembic_version =='
SELECT * FROM alembic_version;
\echo '\n== accounts: roles (with user and privilege counts) =='
SELECT r.role_code, r.role_name, r.hierarchy_level, r.is_active,
       (SELECT count(*) FROM accounts a WHERE a.role_code = r.role_code) AS users,
       (SELECT count(*) FROM role_privileges rp WHERE rp.role_code = r.role_code) AS privileges
FROM roles r ORDER BY r.hierarchy_level, r.role_code;
\echo '\n== accounts: departments =='
SELECT department_code, department_name, department_acronym, is_active, display_order
FROM departments ORDER BY display_order, department_code;
\echo '\n== accounts: positions =='
SELECT position_code, position_name, position_acronym, position_status,
       default_department_code AS dept, default_role_code AS role, hierarchy_level AS lvl, display_order AS ord
FROM positions ORDER BY hierarchy_level, display_order, position_code;
\echo '\n== accounts: privileges per role =='
SELECT rp.role_code, string_agg(p.privilege_name, ', ' ORDER BY p.privilege_name) AS privileges
FROM role_privileges rp JOIN privileges p USING (privilege_id)
GROUP BY rp.role_code ORDER BY rp.role_code;
\echo '\n== accounts: staff directory =='
SELECT user_id, username, full_name, email, position_code AS pos, role_code AS role,
       department_code AS dept, status, is_public_visible AS public, join_date, last_login_at::date AS last_login
FROM accounts ORDER BY user_id;
\echo '\n== accounts: employment_timeline =='
SELECT timeline_id AS id, user_id, position_code AS pos, department_code AS dept, role_code AS role,
       started_at, ended_at, change_reason, is_visible_on_profile AS vis, notes, created_by_user_id AS by
FROM employment_timeline ORDER BY user_id, started_at, timeline_id;
SQL
  "${APX[@]}" <<'SQL'
\echo '\n== apex: row counts =='
SELECT relname AS table_name, n_live_tup AS approx_rows FROM pg_stat_user_tables ORDER BY relname;
\echo '\n== apex: article categories =='
SELECT category_id, slug, name_en, is_active, display_order FROM article_categories ORDER BY display_order, category_id;
\echo '\n== apex: articles (no bodies) =='
SELECT article_id, slug, status, published_at::date AS published, author_user_id AS author_id,
       author_name_cached AS author, category_id AS cat, is_public_visible AS public, is_featured AS feat
FROM articles ORDER BY published_at DESC NULLS LAST, article_id;
SQL
} > "$F91" 2>&1

# ---------------------------------------------------------------- 92 AUDIT
F92="$OUT/PSF-KB-92-DB-AUDIT.txt"
{
  echo "PSF DB AUDIT (read-only checks) | $NOW"
  echo "Every check lists PROBLEM rows. An empty result means the check passed."
  "${ACC[@]}" <<'SQL'
\echo '\n######## psf_accounts ########'
\echo '\n== A1 accounts row disagrees with its open employment_timeline row (or has none) =='
SELECT a.user_id, a.username, a.status,
       a.position_code AS acc_pos, t.position_code AS tl_pos,
       a.department_code AS acc_dep, t.department_code AS tl_dep,
       a.role_code AS acc_role, t.role_code AS tl_role
FROM accounts a
LEFT JOIN employment_timeline t ON t.user_id = a.user_id AND t.ended_at IS NULL
WHERE t.timeline_id IS NULL
   OR a.position_code IS DISTINCT FROM t.position_code
   OR a.department_code IS DISTINCT FROM t.department_code
   OR a.role_code IS DISTINCT FROM t.role_code
ORDER BY a.user_id;
\echo '\n== A2 users with more than one open timeline row =='
SELECT user_id, count(*) AS open_rows, array_agg(timeline_id ORDER BY timeline_id) AS timeline_ids
FROM employment_timeline WHERE ended_at IS NULL
GROUP BY user_id HAVING count(*) > 1 ORDER BY user_id;
\echo '\n== A3 status disagrees with timeline (active without open row, or not-active with open row) =='
SELECT a.user_id, a.username, a.status,
       EXISTS (SELECT 1 FROM employment_timeline t WHERE t.user_id = a.user_id AND t.ended_at IS NULL) AS has_open_row
FROM accounts a
WHERE (a.status = 'active') <> EXISTS (SELECT 1 FROM employment_timeline t WHERE t.user_id = a.user_id AND t.ended_at IS NULL)
ORDER BY a.user_id;
\echo '\n== A4 overlapping timeline rows for the same user =='
SELECT x.user_id, x.timeline_id AS row_a, x.started_at AS a_start, x.ended_at AS a_end,
       y.timeline_id AS row_b, y.started_at AS b_start, y.ended_at AS b_end
FROM employment_timeline x
JOIN employment_timeline y ON y.user_id = x.user_id AND y.timeline_id > x.timeline_id
 AND daterange(x.started_at, x.ended_at, '[)') && daterange(y.started_at, y.ended_at, '[)')
ORDER BY x.user_id, x.timeline_id;
\echo '\n== A5 zero-length timeline rows (started_at = ended_at) =='
SELECT timeline_id, user_id, position_code, started_at, ended_at, change_reason
FROM employment_timeline WHERE ended_at = started_at ORDER BY user_id, timeline_id;
\echo '\n== A6 accounts.join_date differs from first timeline start =='
SELECT a.user_id, a.username, a.join_date, min(t.started_at) AS first_start
FROM accounts a JOIN employment_timeline t ON t.user_id = a.user_id
GROUP BY a.user_id, a.username, a.join_date
HAVING a.join_date IS DISTINCT FROM min(t.started_at)
ORDER BY a.user_id;
\echo '\n== A7 positions held by more than one active person right now =='
SELECT t.position_code, p.position_name, count(*) AS holders, array_agg(t.user_id ORDER BY t.user_id) AS user_ids
FROM employment_timeline t
JOIN positions p ON p.position_code = t.position_code
JOIN accounts a ON a.user_id = t.user_id AND a.status = 'active'
WHERE t.ended_at IS NULL
GROUP BY t.position_code, p.position_name HAVING count(*) > 1 ORDER BY t.position_code;
\echo '\n== A8 active staff sitting on a non-Active position =='
SELECT a.user_id, a.username, a.position_code, p.position_status
FROM accounts a JOIN positions p ON p.position_code = a.position_code
WHERE a.status = 'active' AND p.position_status <> 'Active' ORDER BY a.user_id;
\echo '\n== A9 public visibility by status (staff on public site need active + is_public_visible) =='
SELECT status, is_public_visible, count(*) FROM accounts GROUP BY 1, 2 ORDER BY 1, 2;
\echo '\n== A10 roles in use that have zero privileges =='
SELECT r.role_code, r.role_name, count(a.user_id) AS users
FROM roles r JOIN accounts a ON a.role_code = r.role_code
WHERE NOT EXISTS (SELECT 1 FROM role_privileges rp WHERE rp.role_code = r.role_code)
GROUP BY r.role_code, r.role_name ORDER BY r.role_code;
\echo '\n== A11 locked or failing logins =='
SELECT user_id, username, status, failed_login_count, locked_until, must_change_password, last_login_at
FROM accounts WHERE failed_login_count > 0 OR locked_until IS NOT NULL ORDER BY user_id;
\echo '\n== A12 login attempts last 14 days =='
SELECT attempted_at::date AS day, success, COALESCE(failure_reason, '-') AS reason, count(*)
FROM login_attempts WHERE attempted_at > now() - interval '14 days'
GROUP BY 1, 2, 3 ORDER BY 1 DESC, 2, 3;
\echo '\n== A13 session table hygiene =='
SELECT count(*) FILTER (WHERE revoked_at IS NULL AND expires_at > now()) AS live,
       count(*) FILTER (WHERE revoked_at IS NULL AND expires_at <= now()) AS expired_not_revoked,
       count(*) AS total FROM sessions;
SQL
  for side in ACC APX; do
    if [ "$side" = "ACC" ]; then RUN=("${ACC[@]}"); LABEL=psf_accounts; else RUN=("${APX[@]}"); LABEL=psf_apex; fi
    echo; echo "######## generic checks: $LABEL ########"
    "${RUN[@]}" <<'SQL'
\echo '\n== G1 duplicate indexes (same table, same columns, same predicate) =='
SELECT indrelid::regclass AS table_name, array_agg(indexrelid::regclass ORDER BY indexrelid::regclass::text) AS same_indexes
FROM pg_index
GROUP BY indrelid, indkey::text, indclass::text, COALESCE(indexprs::text, ''), COALESCE(indpred::text, '')
HAVING count(*) > 1 ORDER BY 1;
\echo '\n== G2 tables with more than one timestamp trigger =='
SELECT event_object_table AS table_name, array_agg(DISTINCT trigger_name) AS triggers
FROM information_schema.triggers
WHERE trigger_schema = 'public'
  AND (action_statement ILIKE '%set_updated_at%' OR action_statement ILIKE '%stamp_timestamps%')
GROUP BY event_object_table HAVING count(DISTINCT trigger_name) > 1 ORDER BY 1;
\echo '\n== G3 user-id columns that are not bigint (accounts.user_id is bigint) =='
SELECT table_name, column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND column_name LIKE '%user_id' AND data_type <> 'bigint' ORDER BY 1, 2;
\echo '\n== G4 server settings =='
SELECT current_database() AS db, version() AS version, current_setting('ssl') AS ssl,
       current_setting('TimeZone') AS tz, pg_size_pretty(pg_database_size(current_database())) AS size;
SQL
  done
  "${APX[@]}" <<'SQL'
\echo '\n######## psf_apex ########'
\echo '\n== P1 schema versioning table present? (NULL = apex schema is not versioned) =='
SELECT to_regclass('public.alembic_version') AS alembic_version, to_regclass('public.schema_migrations') AS schema_migrations;
\echo '\n== P2 content visibility summary =='
SELECT 'articles' AS tbl, status AS state, is_public_visible::text AS flag, count(*) FROM articles GROUP BY 2, 3
UNION ALL SELECT 'events', status, is_public_visible::text || '/' || is_publicly_visible::text, count(*) FROM events GROUP BY 2, 3
UNION ALL SELECT 'galleries', status, is_public_visible::text, count(*) FROM galleries GROUP BY 2, 3
UNION ALL SELECT 'newsletters', status, is_public_visible::text, count(*) FROM newsletters GROUP BY 2, 3
UNION ALL SELECT 'banners', placement, is_active::text, count(*) FROM banners GROUP BY 2, 3
UNION ALL SELECT 'partners', category, is_active::text, count(*) FROM partners GROUP BY 2, 3
UNION ALL SELECT 'site_announcements', status, (now() BETWEEN starts_at AND ends_at)::text, count(*) FROM site_announcements GROUP BY 2, 3
ORDER BY 1, 2, 3;
\echo '\n== P3 banners and whether each is live right now =='
SELECT banner_id, placement, is_active, starts_at::date AS starts, ends_at::date AS ends,
       (is_active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now())) AS live_now,
       left(image_path, 70) AS image_path
FROM banners ORDER BY placement, display_order, banner_id;
\echo '\n== P4 events: duplicated columns that disagree (start_at vs starts_at, visibility pair, venue pair, body pair) =='
SELECT event_id, slug, starts_at, start_at, is_public_visible AS pub_a, is_publicly_visible AS pub_b,
       (location_name IS DISTINCT FROM venue) AS venue_differs,
       (description_en IS DISTINCT FROM body_en) AS body_differs
FROM events
WHERE start_at IS DISTINCT FROM starts_at OR is_public_visible <> is_publicly_visible
   OR location_name IS DISTINCT FROM venue OR description_en IS DISTINCT FROM body_en
ORDER BY event_id;
\echo '\n== P5 published articles hidden from the public (future date or not visible) =='
SELECT article_id, slug, published_at, is_public_visible
FROM articles WHERE status = 'published' AND (published_at > now() OR NOT is_public_visible) ORDER BY article_id;
\echo '\n== P6 intake per day, last 14 days (page_views / ai_inquiries / inbox_messages) =='
SELECT d::date AS day,
       (SELECT count(*) FROM page_views v WHERE v.viewed_at >= d AND v.viewed_at < d + interval '1 day') AS page_views,
       (SELECT count(*) FROM ai_inquiries q WHERE q.created_at >= d AND q.created_at < d + interval '1 day') AS ai_inquiries,
       (SELECT count(*) FROM inbox_messages m WHERE m.submitted_at >= d AND m.submitted_at < d + interval '1 day') AS inbox
FROM generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') AS d
ORDER BY 1 DESC;
SQL

  echo; echo "######## X1 cross-database staff references (apex *_user_id -> accounts.user_id) ########"
  echo "Joined in the shell, not in SQL: the two databases stay independent."
  echo "MISSING = id not in accounts | STALE = cached name differs | INACTIVE = account not active"
  "${ACC[@]}" -At -F $'\t' -c "SELECT user_id, full_name, status FROM accounts ORDER BY 1" > "$TMP/acc.tsv"
  "${APX[@]}" -At -F $'\t' -c "
    SELECT c.table_name, c.column_name,
           COALESCE((SELECT n.column_name FROM information_schema.columns n
                     WHERE n.table_schema = 'public' AND n.table_name = c.table_name
                       AND n.column_name = regexp_replace(c.column_name, 'user_id$', 'name_cached')), '')
    FROM information_schema.columns c
    WHERE c.table_schema = 'public' AND c.column_name LIKE '%user_id'
    ORDER BY 1, 2" > "$TMP/refs.tsv"
  : > "$TMP/apx.tsv"
  while IFS=$'\t' read -r tbl col cached; do
    [ -z "$tbl" ] && continue
    namecol="NULL"; [ -n "$cached" ] && namecol="$cached"
    "${APX[@]}" -At -F $'\t' -c "SELECT '$tbl.$col', $col::bigint, COALESCE($namecol::text, ''), count(*) FROM $tbl WHERE $col IS NOT NULL GROUP BY 2, 3" >> "$TMP/apx.tsv"
  done < "$TMP/refs.tsv"
  echo "Reference columns found: $(wc -l < "$TMP/refs.tsv")"
  awk -F'\t' '
    NR == FNR { name[$1] = $2; st[$1] = $3; next }
    {
      ref = $1; id = $2; cached = $3; rows = $4
      if (!(id in name))             { printf "MISSING   %-40s user_id=%-6s rows=%-4s cached=\"%s\"\n", ref, id, rows, cached; bad++ }
      else {
        if (cached != "" && cached != name[id]) { printf "STALE     %-40s user_id=%-6s rows=%-4s cached=\"%s\" accounts=\"%s\"\n", ref, id, rows, cached, name[id]; bad++ }
        if (st[id] != "active")      { printf "INACTIVE  %-40s user_id=%-6s rows=%-4s %s (%s)\n", ref, id, rows, name[id], st[id]; bad++ }
      }
      total++
    }
    END { printf "checked %d (column,user) pairs, %d findings\n", total, bad + 0 }
  ' "$TMP/acc.tsv" "$TMP/apx.tsv"
} > "$F92" 2>&1

[ "$DB_ONLY" = "1" ] && { ls -la "$OUT"/PSF-KB-9*.txt; exit 0; }

# ---------------------------------------------------------------- 93 RUNTIME
F93="$OUT/PSF-KB-93-RUNTIME.txt"
{
  echo "PSF VPS RUNTIME SNAPSHOT | $NOW | host $(hostname)"
  section "system"
  uptime; free -h; df -h / | tail -1
  echo "kernel: $(uname -r)"
  echo "reboot required: $([ -f /var/run/reboot-required ] && echo yes || echo no)"
  ip -4 -brief addr | grep -v '^lo'
  section "deployed code and toolchain (as psfuser)"
  sudo -u psfuser -H bash -lc "cd $SITE && echo \"HEAD: \$(git log -1 --format='%h %s (%ci)')\" && git status --short | head -30; echo node \$(node -v) pnpm \$(pnpm -v 2>/dev/null) npm \$(npm -v); cd api && .venv/bin/alembic current 2>&1 | tail -2; .venv/bin/alembic heads 2>&1 | tail -2"
  section "pm2"
  sudo -u psfuser -H bash -lc "pm2 list --no-color"
  section "api route list (from openapi)"
  for u in http://127.0.0.1:8000/openapi.json http://127.0.0.1:8000/api/v1/openapi.json; do
    if curl -sf "$u" -o "$TMP/openapi.json"; then
      python3 -c "import json,sys; d=json.load(open(sys.argv[1])); [print(m.upper().ljust(7), p) for p,v in sorted(d.get('paths',{}).items()) for m in v]" "$TMP/openapi.json"
      break
    fi
  done
  [ -s "$TMP/openapi.json" ] || echo "openapi.json not exposed (docs disabled in production)"
  section "health"
  for u in http://127.0.0.1:8000/api/v1/public/connect/sectors http://127.0.0.1:3000 http://127.0.0.1:3001 https://psf.org.rw https://accounts.psf.org.rw; do
    printf '%-60s %s\n' "$u" "$(curl -s -o /dev/null -m 10 -w '%{http_code} %{time_total}s' "$u")"
  done
  section "psf-api errors (last 120 lines)"
  sudo -u psfuser -H bash -lc "pm2 logs psf-api --err --lines 120 --nostream --no-color" 2>&1 | tail -125
  section "nginx sites-enabled"
  for f in /etc/nginx/sites-enabled/*; do echo "--- $f"; grep -v -E '^\s*(#|$)' "$f"; done
  section "scheduled jobs (backups?)"
  sudo -u psfuser crontab -l 2>&1 | grep -v '^#'
  sudo crontab -l 2>&1 | grep -v '^#'
  systemctl list-timers --no-pager | head -15
} > "$F93" 2>&1

echo "Snapshot written:"
ls -la "$OUT"/PSF-KB-9*.txt
