#!/usr/bin/env bash
# PSF backups. Run as root (systemd timers; or "sudo psf backup …").
#   psf-backup.sh weekly    Sundays 03:00: both databases + uploads + logs. NEVER deleted automatically: when more
#                           than 5 exist, the super admin is asked (Dashboard → System → Backups, or "psf backup clean").
#   psf-backup.sh daily     every night 02:30: both databases + uploads, the last 7 nights kept (safety net)
#   psf-backup.sh manual    same as weekly, kept under manual/ (before big changes)
#   psf-backup.sh verify    restore the newest accounts dump into a scratch DB and count tables
#   psf-backup.sh clean     delete the weekly sets older than the newest 5 (asks first unless --yes)
#   psf-backup.sh status
# Settings come from /etc/psf-backup.env (see ops/backup/psf-backup.env.example).
set -euo pipefail
umask 027

CONF="${PSF_BACKUP_CONF:-/etc/psf-backup.env}"
# shellcheck source=/dev/null
[ -f "$CONF" ] && . "$CONF"
DIR="${BACKUP_DIR:-/var/backups/psf}"
DBS="${BACKUP_DATABASES:-psf_accounts psf_apex}"
UPLOADS="${BACKUP_UPLOADS:-/opt/apps/psf-site/api/uploads}"
KEEP_DAILY="${BACKUP_KEEP_DAILY:-7}"
KEEP_WEEKLY="${BACKUP_KEEP_WEEKLY:-5}"
LOGS="${BACKUP_LOGS:-/var/log/psf /var/log/nginx /var/log/psf-watch.log /var/log/audit}"
APP_USER="${BACKUP_APP_USER:-psfapp}"
KEEP_MONTHLY="${BACKUP_KEEP_MONTHLY:-12}"
KEEP_MANUAL="${BACKUP_KEEP_MANUAL:-10}"
GROUP="${BACKUP_GROUP:-psf-backup}"; getent group "$GROUP" >/dev/null || GROUP=root
REMOTE="${BACKUP_REMOTE:-}"
REMOTE_PORT="${BACKUP_REMOTE_PORT:-2223}"
REMOTE_KEY="${BACKUP_REMOTE_KEY:-/root/.ssh/psf_backup}"
PGUSER_SYS="${BACKUP_PG_SYSTEM_USER:-postgres}"

log(){ echo "$(date -u +%FT%TZ) $*"; }
die(){ log "ERROR: $*"; exit 1; }
[ "$(id -u)" -eq 0 ] || die "run as root"

prepare(){
  install -d -m 750 -o root -g "$GROUP" "$DIR" "$DIR/daily" "$DIR/monthly" "$DIR/manual" "$DIR/weekly"
  # the dashboard (API, runs as psfapp) lists, downloads and, after the super admin confirms, deletes old weekly sets
  if id "$APP_USER" >/dev/null 2>&1 && command -v setfacl >/dev/null; then
    setfacl -m "u:$APP_USER:rx" "$DIR" "$DIR/daily" "$DIR/manual" "$DIR/monthly" 2>/dev/null || true
    setfacl -m "u:$APP_USER:rwx" "$DIR/weekly" 2>/dev/null || true
  fi
}

dump_all(){
  local kind="$1" stamp out sha files=() total=0
  stamp="$(date +%Y%m%d-%H%M%S)"
  out="$DIR/$kind"
  for db in $DBS; do
    local f="$out/${db}-${stamp}.sql.gz"
    runuser -u "$PGUSER_SYS" -- pg_dump --no-owner --no-acl --format=plain "$db" | gzip -6 > "$f.part"
    gzip -t "$f.part" || die "corrupt dump for $db"
    mv "$f.part" "$f"
    files+=("$f")
  done
  if [ -d "$UPLOADS" ]; then
    local u="$out/uploads-${stamp}.tar.gz"
    tar -C "$(dirname "$UPLOADS")" -czf "$u.part" "$(basename "$UPLOADS")"
    mv "$u.part" "$u"
    files+=("$u")
  fi
  if [ "$kind" = weekly ] || [ "$kind" = manual ]; then     # logs: app, nginx, security, audit + 7 days of journal
    local l="$out/logs-${stamp}.tar.gz" j existing=() p
    j=$(mktemp -d); journalctl --since "-7 days" --no-pager -o short-iso > "$j/journal-7d.txt" 2>/dev/null || true
    for p in $LOGS; do [ -e "$p" ] && existing+=("${p#/}"); done
    tar -czf "$l.part" -C / "${existing[@]}" -C "$j" journal-7d.txt 2>/dev/null || tar -czf "$l.part" -C "$j" journal-7d.txt
    rm -rf "$j"; mv "$l.part" "$l"; files+=("$l")
  fi
  chgrp "$GROUP" "${files[@]}"
  chmod 640 "${files[@]}"
  if id "$APP_USER" >/dev/null 2>&1 && command -v setfacl >/dev/null; then setfacl -m "u:$APP_USER:r" "${files[@]}" 2>/dev/null || true; fi
  local json="" sep=""
  for f in "${files[@]}"; do
    sha="$(sha256sum "$f" | cut -d' ' -f1)"
    local size; size="$(stat -c %s "$f")"
    total=$((total + size))
    json="${json}${sep}{\"file\":\"$kind/$(basename "$f")\",\"bytes\":$size,\"sha256\":\"$sha\"}"
    sep=","
  done
  if [ "$kind" = daily ] && [ "$(date +%d)" = "01" ]; then
    for f in "${files[@]}"; do cp -p "$f" "$DIR/monthly/"; done
  fi
  echo "$stamp|$total|$json"
}

rotate(){
  local sub="$1" keep="$2"
  for prefix in $DBS uploads logs; do
    { ls -1t "$DIR/$sub/${prefix}-"*.gz 2>/dev/null || true; } | tail -n +"$((keep + 1))" | xargs -r rm -f
  done
}

offsite(){
  [ -n "$REMOTE" ] || { echo "not configured"; return 0; }
  [ -f "$REMOTE_KEY" ] || { echo "failed: key $REMOTE_KEY missing"; return 0; }
  if rsync -a --partial --timeout=120 -e "ssh -p $REMOTE_PORT -i $REMOTE_KEY -o BatchMode=yes -o StrictHostKeyChecking=accept-new" \
      "$DIR/daily" "$DIR/monthly" "$REMOTE/" >/dev/null 2>&1; then
    echo "ok"
  else
    echo "failed: rsync to $REMOTE"
  fi
}

run(){
  local kind="$1" started result stamp total files off
  started="$(date -u +%FT%TZ)"
  prepare
  result="$(dump_all "$kind")"
  stamp="${result%%|*}"; result="${result#*|}"; total="${result%%|*}"; files="${result#*|}"
  case "$kind" in
    daily) rotate daily "$KEEP_DAILY"; rotate monthly "$KEEP_MONTHLY"
           # GUIDE-029: replaced pictures/PDFs wait 150 days in uploads/_deleted, then go
           [ -d "$UPLOADS/_deleted" ] && find "$UPLOADS/_deleted" -type f -mtime +150 -delete 2>/dev/null && find "$UPLOADS/_deleted" -mindepth 1 -type d -empty -delete 2>/dev/null ;;
    manual) rotate manual "$KEEP_MANUAL" ;;
    weekly) local n; n=$(weekly_sets | wc -l)
            [ "$n" -gt "$KEEP_WEEKLY" ] && log "$n weekly backups (target $KEEP_WEEKLY): delete the old ones in Dashboard → System → Backups, or: sudo psf backup clean" ;;
  esac
  off="$( [ "$kind" = daily ] || [ "$kind" = weekly ] && offsite || echo "skipped (manual)")"
  printf '{"kind":"%s","stamp":"%s","started_at":"%s","finished_at":"%s","bytes":%s,"files":[%s],"offsite":"%s","host":"%s"}\n' \
    "$kind" "$stamp" "$started" "$(date -u +%FT%TZ)" "$total" "$files" "$off" "$(hostname)" > "$DIR/latest.json.part"
  chgrp "$GROUP" "$DIR/latest.json.part"; chmod 640 "$DIR/latest.json.part"
  mv "$DIR/latest.json.part" "$DIR/latest.json"
  log "$kind backup $stamp done: $total bytes, offsite: $off"
}

verify(){
  local f scratch="psf_restore_check"
  f="$(ls -1t "$DIR"/daily/psf_accounts-*.sql.gz "$DIR"/manual/psf_accounts-*.sql.gz 2>/dev/null | head -1)"
  [ -n "$f" ] || die "no accounts dump found"
  runuser -u "$PGUSER_SYS" -- dropdb --if-exists "$scratch"
  runuser -u "$PGUSER_SYS" -- createdb "$scratch"
  gunzip -c "$f" | runuser -u "$PGUSER_SYS" -- psql -q -v ON_ERROR_STOP=1 -d "$scratch" >/dev/null
  local tables rows
  tables="$(runuser -u "$PGUSER_SYS" -- psql -At -d "$scratch" -c "select count(*) from pg_tables where schemaname='public'")"
  rows="$(runuser -u "$PGUSER_SYS" -- psql -At -d "$scratch" -c "select count(*) from accounts")"
  runuser -u "$PGUSER_SYS" -- dropdb "$scratch"
  log "restore check OK: $(basename "$f") -> $tables tables, $rows accounts"
}

weekly_sets(){ ls -1 "$DIR/weekly" 2>/dev/null | sed -nE 's/.*-([0-9]{8}-[0-9]{6})\.(sql|tar)\.gz$/\1/p' | sort -ru; }

clean(){
  local old n s
  mapfile -t old < <(weekly_sets | tail -n +"$((KEEP_WEEKLY + 1))")
  n=${#old[@]}
  [ "$n" -gt 0 ] || { log "nothing to delete: $(weekly_sets | wc -l) weekly backups (keep $KEEP_WEEKLY)"; return 0; }
  echo "Weekly backups older than the newest $KEEP_WEEKLY: ${old[*]}"
  if [ "${1:-}" != --yes ]; then read -r -p "Delete these $n sets for good? Type DELETE: " a; [ "$a" = DELETE ] || { echo "kept"; return 1; }; fi
  for s in "${old[@]}"; do rm -f "$DIR/weekly/"*"-$s".sql.gz "$DIR/weekly/"*"-$s".tar.gz; done
  log "deleted $n old weekly backup sets"
}

status(){
  [ -f "$DIR/latest.json" ] && cat "$DIR/latest.json" || echo "no backup yet"
  du -sh "$DIR"/weekly "$DIR"/daily "$DIR"/monthly "$DIR"/manual 2>/dev/null || true
  echo "weekly sets: $(weekly_sets | wc -l) (keep $KEEP_WEEKLY; older ones are deleted only when you confirm)"
}

case "${1:-}" in
  daily) run daily ;;
  weekly) run weekly ;;
  manual) run manual ;;
  clean) clean "${2:-}" ;;
  verify) verify ;;
  status) status ;;
  *) sed -n '2,10p' "$0"; exit 1 ;;
esac
