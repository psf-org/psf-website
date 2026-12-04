#!/usr/bin/env bash
# Maintenance page for all PSF sites (served by nginx, works even when every app is stopped).
#   bash tools/maintenance.sh on                                  # until switched off, "back shortly"
#   bash tools/maintenance.sh on --for 45m                        # countdown of 45 minutes (also 2h, 90m)
#   bash tools/maintenance.sh on --until "2026-11-23 18:00"       # countdown to a Kigali time
#   bash tools/maintenance.sh on --for 1h --message "Upgrading the staff dashboard and the public site."
#   bash tools/maintenance.sh off | status | snapshot
# "on" also refreshes the page's banners and latest news from the database (tools/maint_snapshot.py).
# Server: run through "sudo psf maint on|off" (as psfapp). Laptop: as yourself. Files: /var/lib/psf/maintenance.on (the switch), /var/lib/psf/maint/ (state.json, snapshot.json, img/).
set -eu
cd "$(dirname "$0")/.."
DIR=/var/lib/psf
FLAG=$DIR/maintenance.on
MAINT=$DIR/maint
cmd=${1:-status}; shift || true
UNTIL=""; MSG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --for) n=${2:?}; shift
           case "$n" in *h) UNTIL=$(TZ=Africa/Kigali date -d "+${n%h} hours" --iso-8601=seconds) ;;
                        *m) UNTIL=$(TZ=Africa/Kigali date -d "+${n%m} minutes" --iso-8601=seconds) ;;
                        *) echo "--for takes 30m, 2h …"; exit 1 ;; esac ;;
    --until) UNTIL=$(TZ=Africa/Kigali date -d "${2:?}" --iso-8601=seconds) || { echo "cannot read the time: $2"; exit 1; }; shift ;;
    --message) MSG=${2:?}; shift ;;
    *) echo "unknown option $1"; exit 1 ;;
  esac
  shift
done
[ -d "$DIR" ] && [ -w "$DIR" ] || { echo "$DIR is missing or not writable (psfadmin: sudo install -d -o psfapp -g psfapp $DIR $MAINT)"; exit 1; }
mkdir -p "$MAINT"

snapshot(){ [ -x api/.venv/bin/python ] && PSF_MAINT_DIR="$MAINT" api/.venv/bin/python tools/maint_snapshot.py || echo "(snapshot skipped: database not reachable; the page shows its built-in content)"; }

case "$cmd" in
on)
  python3 - "$MAINT/state.json" "$UNTIL" "$MSG" <<'PY'
import json, os, sys
path, until, msg = sys.argv[1:4]
data = {"active": True, "until": until or None, "message": msg or None}
tmp = path + ".tmp"
with open(tmp, "w", encoding="utf-8") as f:
    json.dump(data, f)
os.replace(tmp, path)
PY
  snapshot || true
  touch "$FLAG"
  echo "maintenance ON${UNTIL:+ until $UNTIL}"
  ;;
off)
  rm -f "$FLAG" "$MAINT/state.json"
  echo "maintenance OFF"
  ;;
snapshot) snapshot ;;
status)
  if [ -f "$FLAG" ]; then echo "maintenance ON"; [ -f "$MAINT/state.json" ] && cat "$MAINT/state.json" && echo; else echo "maintenance OFF"; fi
  ;;
*) sed -n 2,9p "$0"; exit 1 ;;
esac
