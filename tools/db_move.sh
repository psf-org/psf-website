#!/usr/bin/env bash
# Move all PSF data (both databases + uploaded files) from one machine to another in one file.
#   bash tools/db_move.sh export                    # laptop: writes ~/psf-private/move/psf-data-<date>.tgz
#   bash tools/db_move.sh send [host]               # laptop: copies the newest export to the server (default psf-base)
#   bash tools/db_move.sh import <file.tgz>         # server: backs up what is there, restores, migrates, checks counts
#   bash tools/db_move.sh counts                    # row count of every table in both databases
#   bash tools/db_move.sh clean-tests               # remove accounts left by the API tests (pytest.*)
# Run from the repository root (or anywhere inside it). Connection details come from api/.env
# (DATABASE_URL / APEX_DATABASE_URL, or their _SYNC versions); environment variables of the same name win.
# The archive holds staff personal data: it is created chmod 600, never commit or email it, shred it after import.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
die(){ printf '\033[1;31m%s\033[0m\n' "$*" >&2; exit 1; }
say(){ printf '\033[1;32m== %s\033[0m\n' "$*"; }
for c in pg_dump pg_restore psql tar sha256sum; do command -v "$c" >/dev/null || die "$c is not installed"; done

envval(){ # envval NAME [NAME...] → first non-empty value from the environment, then api/.env
  local n v
  for n in "$@"; do v=${!n:-}; [ -n "$v" ] && { echo "$v"; return; }; done
  [ -f api/.env ] || return 0
  for n in "$@"; do
    v=$(grep -E "^\s*$n\s*=" api/.env | tail -n1 | sed -E "s/^\s*$n\s*=\s*//; s/^['\"]//; s/['\"]\s*$//")
    [ -n "$v" ] && { echo "$v"; return; }
  done
}
libpq(){ echo "$1" | sed -E 's#^postgresql\+[a-z0-9]+://#postgresql://#'; }
ACC=$(libpq "$(envval DATABASE_URL_SYNC DATABASE_URL)")
APX=$(libpq "$(envval APEX_DATABASE_URL_SYNC APEX_DATABASE_URL)")
[ -n "$ACC" ] && [ -n "$APX" ] || die "Database URLs not found in api/.env"
UPLOADS=$(envval UPLOAD_ROOT); UPLOADS=${UPLOADS:-$ROOT/api/uploads}
case "$UPLOADS" in /*) ;; *) UPLOADS="$ROOT/api/$UPLOADS" ;; esac

counts(){ # counts URL → "table rows" lines, sorted
  psql "$1" -Atq -c "SELECT format('SELECT %L || '' '' || count(*) FROM %I;', table_name, table_name) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1" \
    | psql "$1" -Atq
}

case "${1:-}" in
export)
  OUT=${2:-$HOME/psf-private/move}
  mkdir -p "$OUT"; chmod 700 "$OUT"
  STAMP=$(date +%Y%m%d-%H%M); WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
  umask 077
  left=$(psql "$ACC" -Atq -c "SELECT count(*) FROM accounts WHERE username LIKE 'pytest%'")
  [ "$left" = 0 ] || die "$left test accounts (pytest) are still in psf_accounts. Remove them first: bash tools/db_move.sh clean-tests"
  say "Dumping psf_accounts"; pg_dump "$ACC" -Fc --no-owner --no-privileges -f "$WORK/accounts.dump"
  say "Dumping psf_apex";     pg_dump "$APX" -Fc --no-owner --no-privileges -f "$WORK/apex.dump"
  say "Packing uploads ($UPLOADS)"
  if [ -d "$UPLOADS" ]; then tar -czf "$WORK/uploads.tgz" -C "$(dirname "$UPLOADS")" "$(basename "$UPLOADS")"; else tar -czf "$WORK/uploads.tgz" -T /dev/null; fi
  counts "$ACC" > "$WORK/accounts.counts"; counts "$APX" > "$WORK/apex.counts"
  git rev-parse --short HEAD > "$WORK/commit" 2>/dev/null || echo unknown > "$WORK/commit"
  (cd "$WORK" && sha256sum accounts.dump apex.dump uploads.tgz accounts.counts apex.counts commit > SHA256SUMS)
  FILE="$OUT/psf-data-$STAMP.tgz"
  tar -czf "$FILE" -C "$WORK" .
  chmod 600 "$FILE"
  say "Done"
  echo "$FILE ($(du -h "$FILE" | cut -f1)) · accounts $(wc -l < "$WORK/accounts.counts") tables · apex $(wc -l < "$WORK/apex.counts") tables · code $(cat "$WORK/commit")"
  echo "Copy it:  scp -P 2223 \"$FILE\" <server>:~/"
  ;;
import)
  FILE=${2:?give the .tgz made by export}
  [ -f "$FILE" ] || die "No such file: $FILE"
  WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
  tar -xzf "$FILE" -C "$WORK"
  (cd "$WORK" && sha256sum -c --quiet SHA256SUMS) || die "Archive is damaged (checksum mismatch). Copy it again."
  if command -v pm2 >/dev/null && pm2 jlist 2>/dev/null | grep -q '"status":"online"'; then
    die "Apps are running. Stop them first: pm2 stop all   (start again after the import: pm2 start all)"
  fi
  if [ -z "${PSF_APPS_STOPPED:-}" ] && systemctl is-active -q psf-api 2>/dev/null; then
    die "The website is running. On the server use: sudo psf data <archive>   (it stops and restarts the apps)"
  fi
  BK="$HOME/psf-private/move/before-import-$(date +%Y%m%d-%H%M)"; mkdir -p "$BK"; chmod 700 "$BK"; umask 077
  say "Backing up what is here now → $BK"
  pg_dump "$ACC" -Fc -f "$BK/accounts.dump"; pg_dump "$APX" -Fc -f "$BK/apex.dump"
  [ -d "$UPLOADS" ] && tar -czf "$BK/uploads.tgz" -C "$(dirname "$UPLOADS")" "$(basename "$UPLOADS")" || true
  for pair in "accounts:$ACC" "apex:$APX"; do
    name=${pair%%:*}; url=${pair#*:}
    say "Restoring $name"
    psql "$url" -q -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS citext" -c "CREATE EXTENSION IF NOT EXISTS pgcrypto" \
      || die "Cannot create extensions in $name. As psfadmin: sudo -u postgres psql -d psf_$name -c 'CREATE EXTENSION IF NOT EXISTS citext; CREATE EXTENSION IF NOT EXISTS pgcrypto;'"
    pg_restore -l "$WORK/$name.dump" | grep -vE ' EXTENSION | COMMENT - EXTENSION ' > "$WORK/$name.list"
    pg_restore -d "$url" --clean --if-exists --no-owner --no-privileges --single-transaction -L "$WORK/$name.list" "$WORK/$name.dump" \
      || die "Restore of $name failed and was rolled back; the database is as it was. Backup: $BK"
  done
  say "Restoring uploads → $UPLOADS"
  mkdir -p "$(dirname "$UPLOADS")"
  tar -xzf "$WORK/uploads.tgz" -C "$(dirname "$UPLOADS")"
  chmod -R a+rX "$UPLOADS"   # GUIDE-030: the umask 077 above made them 700/600: nginx could not show the pictures
  say "Migrations"
  api/.venv/bin/python tools/migrate.py up
  say "Checking row counts against the laptop"
  bad=0
  for name in accounts apex; do
    url=$ACC; [ $name = apex ] && url=$APX
    counts "$url" > "$WORK/$name.now"
    while read -r t n; do
      m=$(awk -v t="$t" '$1==t{print $2}' "$WORK/$name.now")
      [ "$t" = schema_migrations ] && continue
      [ "${m:-missing}" = "$n" ] || { echo "  $name.$t: laptop $n, here ${m:-missing}"; bad=1; }
    done < "$WORK/$name.counts"
  done
  [ $bad = 0 ] && echo "All tables match." || echo "Differences above (migrations can add rows to new tables; anything else: stop and check)."
  echo "Data from code version $(cat "$WORK/commit"). Previous data kept in $BK."
  [ -n "${PSF_APPS_STOPPED:-}" ] && echo "Imported." || echo "Now: pm2 start all   and delete the archive: shred -u \"$FILE\""
  ;;
send)
  # GUIDE-030: one command instead of DATA=…; scp "$DATA" (an empty $DATA in a new terminal = scp error)
  HOST=${2:-psf-base}
  F=$(ls -t "$HOME"/psf-private/move/psf-data-*.tgz 2>/dev/null | head -1 || true)
  [ -n "$F" ] || die "no export found: run  bash tools/db_move.sh export  first"
  say "sending $(basename "$F") ($(du -h "$F" | cut -f1)) to $HOST"
  if ! scp -o ConnectTimeout=15 "$F" "$HOST:"; then
    echo "scp (SFTP mode) failed, trying the classic scp protocol …"
    scp -O -o ConnectTimeout=15 "$F" "$HOST:" || {
      echo "scp failed again, sending through ssh instead …"
      ssh "$HOST" "umask 077; cat > '$(basename "$F")'" < "$F" || die "could not copy the file"
    }
  fi
  ssh "$HOST" "sha256sum '$(basename "$F")'" | cut -d' ' -f1 > /tmp/.psf-sum-remote
  [ "$(sha256sum "$F" | cut -d' ' -f1)" = "$(cat /tmp/.psf-sum-remote)" ] && rm -f /tmp/.psf-sum-remote \
    && say "copied and checked. On the server: sudo psf data ~/$(basename "$F") && shred -u ~/psf-data-*.tgz" \
    || die "the copy on $HOST does not match: send again"
  ;;
clean-tests)
  psql "$ACC" -q -v ON_ERROR_STOP=1 -1 \
    -c "ALTER TABLE document_signatures DISABLE TRIGGER trg_signatures_append_only" \
    -c "DELETE FROM document_signatures WHERE signer_user_id IN (SELECT user_id FROM accounts WHERE username LIKE 'pytest%')" \
    -c "ALTER TABLE document_signatures ENABLE TRIGGER trg_signatures_append_only" \
    -c "DELETE FROM accounts WHERE username LIKE 'pytest%'" && echo "test accounts removed" ;;
counts)
  echo "== psf_accounts"; counts "$ACC"; echo "== psf_apex"; counts "$APX" ;;
*)
  sed -n 2,8p "$0"; exit 1 ;;
esac
