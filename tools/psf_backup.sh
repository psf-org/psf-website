#!/usr/bin/env bash
# PSF database + uploads backup.
# Run as psfuser:  bash /opt/apps/psf-site/tools/psf_backup.sh [daily|monthly|manual]
# Passwords come from /home/psfuser/.pgpass (chmod 600). Nothing secret lives in this file.
# Output: /opt/data/backups/<kind>/<YYYY-MM-DD_HHMMSS>/  with *.sql.gz, uploads.tar.gz, SHA256SUMS
# Restore one DB:  gunzip -c psf_accounts.sql.gz | psql -h 127.0.0.1 -U accounts_app -d <target_db>
set -euo pipefail
umask 027

KIND="${1:-manual}"
BACKUP_ROOT="${BACKUP_ROOT:-/opt/data/backups}"
UPLOADS_DIR="${UPLOADS_DIR:-/opt/apps/psf-site/api/uploads}"
DBHOST="${DBHOST:-127.0.0.1}"
DBPORT="${DBPORT:-5432}"
DATABASES="${DATABASES:-psf_accounts:accounts_app psf_apex:apex_app}"

case "$KIND" in
  daily)   KEEP=14 ;;
  monthly) KEEP=12 ;;
  manual)  KEEP=10 ;;
  *) echo "usage: psf_backup.sh [daily|monthly|manual]"; exit 2 ;;
esac

STAMP="$(date '+%Y-%m-%d_%H%M%S')"
DEST="$BACKUP_ROOT/$KIND/$STAMP"
LOG="$BACKUP_ROOT/backup.log"
mkdir -p "$DEST"

log() { echo "$(date '+%F %T') [$KIND] $*" | tee -a "$LOG"; }
fail() { log "FAILED: $*"; touch "$DEST/FAILED"; exit 1; }

log "start -> $DEST"
for pair in $DATABASES; do
  db="${pair%%:*}"
  user="${pair##*:}"
  file="$DEST/$db.sql.gz"
  pg_dump -h "$DBHOST" -p "$DBPORT" -U "$user" -d "$db" --no-owner --no-privileges -w \
    | gzip -6 > "$file" || fail "pg_dump $db"
  gzip -t "$file" || fail "gzip check $db"
  gunzip -c "$file" | tail -n 5 | grep -q "PostgreSQL database dump complete" || fail "dump of $db is incomplete"
  log "ok $db $(du -h "$file" | cut -f1)"
done

if [ -d "$UPLOADS_DIR" ]; then
  tar -C "$(dirname "$UPLOADS_DIR")" -czf "$DEST/uploads.tar.gz" "$(basename "$UPLOADS_DIR")" || fail "uploads tar"
  log "ok uploads $(du -h "$DEST/uploads.tar.gz" | cut -f1)"
else
  log "skip uploads (no $UPLOADS_DIR)"
fi

(cd "$DEST" && sha256sum ./* > SHA256SUMS)

mapfile -t OLD < <(find "$BACKUP_ROOT/$KIND" -mindepth 1 -maxdepth 1 -type d | sort | head -n -"$KEEP")
for d in "${OLD[@]}"; do
  rm -rf -- "$d"
  log "pruned $(basename "$d")"
done

log "done $(du -sh "$DEST" | cut -f1)"
