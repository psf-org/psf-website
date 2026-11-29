#!/usr/bin/env bash
# PSF content export: data as CSV + every referenced picture/PDF, for migration into the new schema.
# READ-ONLY on the databases and on the uploads folder.
# Server:  bash content_export.sh
# Laptop:  UPLOADS=/gadir/psf-apps/psf-website/api/uploads bash tools/content_export.sh
# Output:  ~/psf-export/psf-content-<date>.tgz (+ .sha256)
set -uo pipefail

DBHOST="${DBHOST:-127.0.0.1}"
DBPORT="${DBPORT:-5432}"
UPLOADS="${UPLOADS:-/opt/apps/psf-site/api/uploads}"
OUTROOT="${OUTROOT:-$HOME/psf-export}"
WITH_PRIVATE="${WITH_PRIVATE:-0}"
export PGPASSWORD="${PGPASSWORD:-localdev}"

ACC_TABLES="roles departments positions privileges role_privileges accounts employment_timeline profile_photos clusters translations"
APX_TABLES="article_categories articles banners site_announcements events galleries gallery_items newsletters newsletter_subscribers partners clusters cluster_leaders associations trade_missions trade_mission_registrations bc_sectors bc_venues bc_profiles bc_profile_photos bc_connection_requests bc_meetings bc_facilitators inbox_messages ai_inquiries page_views"
[ "$WITH_PRIVATE" = "1" ] && ACC_TABLES="$ACC_TABLES accounts_info"
EXCLUDE_COLS="password_hash"

STAMP="$(date +%F_%H%M)"
NAME="psf-content-$STAMP"
OUT="$OUTROOT/$NAME"
umask 077
mkdir -p "$OUT/csv" "$OUT/legacy" "$OUT/media"
cd "$OUT" || exit 1

q() { psql -h "$DBHOST" -p "$DBPORT" -U "$1" -d "$2" -X -q -v ON_ERROR_STOP=1 "${@:3}"; }

for pair in "accounts_app:psf_accounts:accounts" "apex_app:psf_apex:apex"; do
  IFS=: read -r user db short <<< "$pair"
  q "$user" "$db" -Atc "SELECT 1" >/dev/null || { echo "Cannot connect to $db as $user"; exit 1; }
done

export_db() {
  local user=$1 db=$2 short=$3 tables=$4 t cols n
  local ddl="legacy/$short.ddl.sql" load="legacy/load_$short.sql"
  printf 'DROP SCHEMA IF EXISTS legacy_%s CASCADE;\nCREATE SCHEMA legacy_%s;\n' "$short" "$short" > "$ddl"
  printf '\\set ON_ERROR_STOP 1\n\\i legacy/%s.ddl.sql\n' "$short" > "$load"
  for t in $tables; do
    if [ -z "$(q "$user" "$db" -Atc "SELECT to_regclass('public.$t')")" ]; then
      echo "skip $db.$t (table not found)" | tee -a report.txt
      continue
    fi
    cols=$(q "$user" "$db" -Atc "
      SELECT string_agg(quote_ident(attname), ',' ORDER BY attnum)
      FROM pg_attribute
      WHERE attrelid = 'public.$t'::regclass AND attnum > 0 AND NOT attisdropped
        AND attgenerated = '' AND attname <> ALL (string_to_array('$EXCLUDE_COLS', ' '))")
    q "$user" "$db" -Atc "
      SELECT 'CREATE TABLE legacy_$short.' || quote_ident('$t') || ' (' ||
             string_agg(quote_ident(a.attname) || ' ' ||
               CASE WHEN ty.typname = 'citext' THEN 'text' ELSE format_type(a.atttypid, a.atttypmod) END,
               ', ' ORDER BY a.attnum) || ');'
      FROM pg_attribute a JOIN pg_type ty ON ty.oid = a.atttypid
      WHERE a.attrelid = 'public.$t'::regclass AND a.attnum > 0 AND NOT a.attisdropped
        AND a.attgenerated = '' AND a.attname <> ALL (string_to_array('$EXCLUDE_COLS', ' '))" >> "$ddl"
    q "$user" "$db" -c "\\copy (SELECT $cols FROM public.$t ORDER BY 1) TO 'csv/$short.$t.csv' WITH (FORMAT csv, HEADER true)"
    printf '\\copy legacy_%s.%s (%s) FROM %s WITH (FORMAT csv, HEADER true)\n' "$short" "$t" "$cols" "'csv/$short.$t.csv'" >> "$load"
    n=$(q "$user" "$db" -Atc "SELECT count(*) FROM public.$t")
    printf '%-10s %-30s %8s rows\n' "$short" "$t" "$n" >> counts.txt
  done
  printf "SELECT '%s' AS loaded, count(*) AS tables FROM information_schema.tables WHERE table_schema = 'legacy_%s';\n" "$short" "$short" >> "$load"
}

echo "== exporting tables"
export_db accounts_app psf_accounts accounts "$ACC_TABLES"
export_db apex_app psf_apex apex "$APX_TABLES"
cat counts.txt

echo "== finding every file path stored in the databases"
refs_sql() {
  cat <<'SQL'
WITH pathcols AS (
  SELECT c.table_name, c.column_name, c.data_type,
         (SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
          WHERE i.indrelid = format('public.%I', c.table_name)::regclass AND i.indisprimary) AS pk
  FROM information_schema.columns c
  JOIN information_schema.tables tb ON tb.table_schema = c.table_schema AND tb.table_name = c.table_name AND tb.table_type = 'BASE TABLE'
  WHERE c.table_schema = 'public'
    AND ((c.data_type IN ('character varying', 'text') AND (c.column_name LIKE '%\_path' OR c.column_name LIKE '%image%' OR c.column_name LIKE '%logo%'))
      OR (c.data_type = 'jsonb' AND (c.column_name LIKE '%image%' OR c.column_name LIKE '%photo%'))
      OR (c.data_type = 'text' AND (c.column_name LIKE 'body%' OR c.column_name LIKE 'content%' OR c.column_name LIKE 'description%' OR c.column_name LIKE 'about%' OR c.column_name = 'biography')))
)
SELECT string_agg(
  CASE
    WHEN data_type = 'jsonb' THEN format(
      $f$SELECT %L, %L, t.%I::text, COALESCE(CASE WHEN jsonb_typeof(e) = 'string' THEN e #>> '{}' END, e->>'path', e->>'url', e->>'src') FROM public.%I t, jsonb_array_elements(CASE WHEN jsonb_typeof(t.%I) = 'array' THEN t.%I ELSE '[]'::jsonb END) e$f$,
      table_name, column_name, pk, table_name, column_name, column_name)
    WHEN column_name LIKE '%\_path' OR column_name LIKE '%image%' OR column_name LIKE '%logo%' THEN format(
      $f$SELECT %L, %L, t.%I::text, t.%I FROM public.%I t WHERE COALESCE(t.%I, '') <> ''$f$,
      table_name, column_name, pk, column_name, table_name, column_name)
    ELSE format(
      $f$SELECT %L, %L, t.%I::text, m[1] FROM public.%I t, regexp_matches(COALESCE(t.%I, ''), '((?:https?://[^\s"''()]*)?/(?:api/)?uploads/[A-Za-z0-9._/%%-]+)', 'g') m$f$,
      table_name, column_name, pk, table_name, column_name)
  END, E'\nUNION ALL\n')
FROM pathcols;
SQL
}
: > media-references.tsv
for pair in "accounts_app:psf_accounts:accounts" "apex_app:psf_apex:apex"; do
  IFS=: read -r user db short <<< "$pair"
  union=$(q "$user" "$db" -At -f <(refs_sql))
  [ -z "$union" ] && continue
  q "$user" "$db" -At -F $'\t' -c "$union" | sed "s/^/$short\t/" >> media-references.tsv
done
sort -u -o media-references.tsv media-references.tsv
echo "$(wc -l < media-references.tsv) file references found"

echo "== copying referenced files from $UPLOADS"
printf 'db\ttable\tcolumn\trow_id\tstored_value\tresult\tfile\n' > media-report.tsv
: > media-list.txt
while IFS=$'\t' read -r short tbl col rid val; do
  [ -z "$val" ] && continue
  rel="$val"
  rel="${rel#http://psf.org.rw}"; rel="${rel#https://psf.org.rw}"; rel="${rel#https://www.psf.org.rw}"; rel="${rel#https://accounts.psf.org.rw}"
  if [[ "$rel" =~ ^https?:// ]]; then
    printf '%s\t%s\t%s\t%s\t%s\texternal_url\t\n' "$short" "$tbl" "$col" "$rid" "$val" >> media-report.tsv
    continue
  fi
  rel="${rel#/}"; rel="${rel#api/}"; rel="${rel#uploads/}"; rel="${rel%%\?*}"
  case "$rel" in *..*|"") printf '%s\t%s\t%s\t%s\t%s\tunsafe_path\t\n' "$short" "$tbl" "$col" "$rid" "$val" >> media-report.tsv; continue ;; esac
  src="$UPLOADS/$rel"
  if [ ! -f "$src" ]; then
    printf '%s\t%s\t%s\t%s\t%s\tmissing\t%s\n' "$short" "$tbl" "$col" "$rid" "$val" "$rel" >> media-report.tsv
    continue
  fi
  mime=$(file -b --mime-type "$src")
  case "$mime" in
    image/jpeg|image/png|image/webp|image/gif|application/pdf) ok=1 ;;
    *) ok=0 ;;
  esac
  if [ "$ok" = "1" ]; then
    install -D -m 600 "$src" "media/$rel"
    echo "$rel" >> media-list.txt
    printf '%s\t%s\t%s\t%s\t%s\tcopied %s\t%s\n' "$short" "$tbl" "$col" "$rid" "$val" "$mime" "$rel" >> media-report.tsv
  else
    printf '%s\t%s\t%s\t%s\t%s\tREFUSED %s\t%s\n' "$short" "$tbl" "$col" "$rid" "$val" "$mime" "$rel" >> media-report.tsv
  fi
done < media-references.tsv
sort -u -o media-list.txt media-list.txt

echo "== files in uploads that no database row points to"
if [ -d "$UPLOADS" ]; then
  (cd "$UPLOADS" && find . -type f | sed 's|^\./||' | sort) > uploads-all.txt
  comm -23 uploads-all.txt media-list.txt | grep -vxFf <(awk -F'\t' '$6 ~ /^REFUSED/ {print $7}' media-report.tsv) > uploads-unreferenced.txt || true
else
  echo "uploads folder $UPLOADS not found" | tee -a report.txt
  : > uploads-all.txt; : > uploads-unreferenced.txt
fi

{
  echo "PSF content export | $STAMP | host $(hostname)"
  echo "uploads folder: $UPLOADS"
  echo
  cat counts.txt
  echo
  echo "files copied     : $(grep -c . media-list.txt)"
  echo "missing on disk  : $(awk -F'\t' '$6=="missing"' media-report.tsv | wc -l)"
  echo "external links   : $(awk -F'\t' '$6=="external_url"' media-report.tsv | wc -l)"
  echo "REFUSED (type)   : $(awk -F'\t' '$6 ~ /^REFUSED/' media-report.tsv | wc -l)"
  echo "unreferenced     : $(grep -c . uploads-unreferenced.txt) (in uploads, used by no row)"
  echo
  awk -F'\t' '$6 ~ /^REFUSED/ || $6=="missing" || $6=="unsafe_path"' media-report.tsv | sed 's/^/  /'
} >> report.txt

rm -f uploads-all.txt
(cd "$OUT" && find . -type f ! -name SHA256SUMS -exec sha256sum {} + | sort -k2 > SHA256SUMS)
cd "$OUTROOT" && tar -czf "$NAME.tgz" "$NAME" && sha256sum "$NAME.tgz" > "$NAME.tgz.sha256"
chmod 600 "$NAME.tgz" "$NAME.tgz.sha256"
echo
cat "$OUT/report.txt"
echo
echo "Archive: $OUTROOT/$NAME.tgz"
