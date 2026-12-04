#!/usr/bin/env bash
# [VM-admin] Take psf.org.rw, www.psf.org.rw and accounts.psf.org.rw offline NOW behind a static maintenance page,
# on ANY server (the old infected psf-prod included), without needing the repository there.
#
#   sudo bash maintenance-now.sh on  [index.html] [--for 2h | --until "2026-12-01 18:00"] [--message "…"]
#                                                   # maintenance page for every PSF domain (HTTP 503 + Retry-After)
#   sudo bash maintenance-now.sh update [--for 30m] [--until …] [--message "…"]   # change countdown/message only
#   sudo bash maintenance-now.sh contain            # also: stop psfuser's apps and the attacker's jobs (old server only)
#   sudo bash maintenance-now.sh off                # put the previous nginx configuration back
#   sudo bash maintenance-now.sh status
# The page shows the message, a live countdown to the Kigali time given, and reloads itself when the site is back.
#
# Copy it with the page:   scp ops/emergency/maintenance-now.sh ops/landing/index.html psf-new:~/
# "on" keeps a full copy of /etc/nginx in /root/nginx-before-maintenance-<date> and only touches nginx: no app,
# database or file is changed. Certificates already on the server are reused (Let's Encrypt or /etc/ssl/managed).
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
NGX=/etc/nginx; WWW=/var/www/psf-maintenance; SITE=$NGX/sites-available/00-psf-maintenance.conf
DOMAINS="psf.org.rw www.psf.org.rw accounts.psf.org.rw"
STATE=/root/.psf-maintenance-backup

cert_for(){ # valid certificate covering the domain with the most days left → "fullchain key" (any Let's Encrypt
  # lineage, the managed links, or whatever nginx uses today). An expired file is never chosen.
  local d=$1 c best="" bestend=0 end
  for c in /etc/ssl/managed/live/$d/fullchain.pem /etc/letsencrypt/live/*/fullchain.pem \
           $(nginx -T 2>/dev/null | grep -oE 'ssl_certificate[[:space:]]+[^;]+' | awk '{print $2}' | sort -u); do
    [ -f "$c" ] || continue
    openssl x509 -in "$c" -noout -ext subjectAltName 2>/dev/null | tr ',' '\n' | sed 's/^ *DNS://' | grep -qxF "$d" || continue
    end=$(date -d "$(openssl x509 -in "$c" -noout -enddate | cut -d= -f2)" +%s 2>/dev/null) || continue
    [ "$end" -gt "$(date +%s)" ] && [ "$end" -gt "$bestend" ] || continue
    local k=${c%fullchain.pem}privkey.pem
    [ -f "$k" ] || k=$(nginx -T 2>/dev/null | grep -A1 -F "ssl_certificate $c" | grep -oE 'ssl_certificate_key[[:space:]]+[^;]+' | awk '{print $2}' | head -1)
    [ -n "$k" ] && [ -f "$k" ] && { best="$c $k"; bestend=$end; }
  done
  [ -n "$best" ] && echo "$best"
}

CMD=${1:-status}; shift || true
PAGE=""; UNTIL=""; MSG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --for) n=${2:?}; shift
           case "$n" in *h) UNTIL=$(TZ=Africa/Kigali date -d "+${n%h} hours" --iso-8601=seconds) ;;
                        *m) UNTIL=$(TZ=Africa/Kigali date -d "+${n%m} minutes" --iso-8601=seconds) ;;
                        *) echo "--for takes 30m, 2h …"; exit 1 ;; esac ;;
    --until) UNTIL=$(TZ=Africa/Kigali date -d "${2:?}" --iso-8601=seconds) || { echo "cannot read the time: $2"; exit 1; }; shift ;;
    --message) MSG=${2:?}; shift ;;
    *) PAGE=$1 ;;
  esac
  shift
done

write_state(){ # the page reads /_maint/state.json: {"active", "until", "message"}. "update" keeps what it is not given.
  install -d -m 755 $WWW/_maint
  python3 - "$WWW/_maint/state.json" "$UNTIL" "$MSG" "$CMD" <<'PY'
import json, os, sys
path, until, msg, cmd = sys.argv[1:5]
old = {}
if cmd == "update" and os.path.exists(path):
    try:
        old = json.load(open(path, encoding="utf-8"))
    except ValueError:
        old = {}
tmp = path + ".tmp"
with open(tmp, "w", encoding="utf-8") as f:
    json.dump({"active": True, "until": until or old.get("until"), "message": msg or old.get("message")}, f)
os.chmod(tmp, 0o644)
os.replace(tmp, path)
PY
}

case "$CMD" in
update)
  [ -f "$STATE" ] || { echo "Maintenance is not on. Use: on"; exit 1; }
  write_state; echo "page updated${UNTIL:+: back at $UNTIL}${MSG:+, message: $MSG}"
  ;;
on)
  [ -f "$STATE" ] && { echo "Maintenance is already on (backup: $(cat "$STATE")). Use: off"; exit 1; }
  BK=/root/nginx-before-maintenance-$(date +%Y%m%d-%H%M%S); cp -a $NGX "$BK"; echo "$BK" > "$STATE"
  install -d -m 755 $WWW
  if [ -n "$PAGE" ] && [ -f "$PAGE" ]; then install -m 644 "$PAGE" $WWW/index.html
  elif [ -f /var/www/psf-landing/index.html ]; then install -m 644 /var/www/psf-landing/index.html $WWW/index.html
  else cat > $WWW/index.html <<'HTML'
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PSF Rwanda · Back shortly</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;
background:#0e5128;color:#fff;text-align:center;padding:24px}main{max-width:560px}h1{font-size:clamp(28px,6vw,44px);margin:0 0 12px}
p{opacity:.9;line-height:1.6}a{color:#fdba74}</style></head><body><main><h1>We are upgrading psf.org.rw</h1>
<p>The Private Sector Federation website and staff services are being moved to a new, faster platform. We will be back very soon.</p>
<p>Questions: <a href="mailto:info@psf.org.rw">info@psf.org.rw</a> · Toll free 2233</p></main></body></html>
HTML
  fi
  write_state
  {
    echo "# Written by maintenance-now.sh on $(date -Is). Remove with: sudo bash maintenance-now.sh off"
    for d in $DOMAINS; do
      read -r CRT KEY <<<"$(cert_for "$d" || true)"
      cat <<EOF
server {
    listen 80;
    server_name $d;
    location /.well-known/acme-challenge/ { root /var/www/letsencrypt; }
    location / { return 301 https://\$host\$request_uri; }
}
EOF
      if [ -n "${CRT:-}" ]; then cat <<EOF
server {
    listen 443 ssl http2;
    server_name $d;
    ssl_certificate $CRT;
    ssl_certificate_key $KEY;
    root $WWW;
    add_header Retry-After 3600 always;
    add_header Cache-Control "no-store" always;
    location / { error_page 503 /index.html; return 503; }
    location = /index.html { internal; }
    location ^~ /_maint/ { add_header Cache-Control "no-store" always; try_files \$uri =404; }
}
EOF
      else echo "# no certificate found for $d: only port 80 (redirect)"; fi
    done
  } > $SITE
  # every other PSF site goes out of the way (they stay in sites-available, "off" brings them back)
  for f in $NGX/sites-enabled/*; do [ -e "$f" ] || continue; grep -qE "server_name[^;]*(psf\.org\.rw)" "$f" && rm -f "$f"; done
  ln -sfn $SITE $NGX/sites-enabled/00-psf-maintenance.conf
  if nginx -t; then { systemctl reload nginx 2>/dev/null || nginx -s reload; }; echo "MAINTENANCE ON for: $DOMAINS (backup $BK)"
  else rm -rf $NGX && cp -a "$BK" $NGX && rm -f "$STATE"; echo "nginx refused the maintenance config: everything put back"; exit 1; fi
  ;;
contain)
  # Old infected server only. Keeps evidence, stops what runs as psfuser, blocks the attacker's tunnel host.
  EV=/root/evidence-$(date +%Y%m%d-%H%M%S); install -d -m 700 "$EV"
  crontab -l -u psfuser > "$EV/psfuser.crontab" 2>/dev/null || true
  ps -u psfuser -o pid,ppid,etime,args > "$EV/psfuser.processes" 2>/dev/null || true
  ls -la /var/tmp/.font-unix /home/psfuser/.tiktouk /home/psfuser/.local/share > "$EV/hidden-folders.txt" 2>&1 || true
  ss -tnp > "$EV/connections.txt" 2>&1 || true
  # GUIDE-023: a hidden program in ~/.cache/.<hex>/run started on every "sudo -iu psfuser" login, and a
  # "redis-server" ran inside the psfadmin session: copy them as evidence, then disarm them (nothing is deleted)
  for f in /home/*/.cache/.*/run /root/.cache/.*/run /tmp/.*/run /var/tmp/.*/run; do
    [ -e "$f" ] || continue
    d=$(dirname "$f"); cp -a "$d" "$EV/$(echo "$d" | tr / _)" 2>/dev/null || true; chmod -R a-x "$d"; echo "  disarmed $f"
  done
  for rc in /home/*/.bashrc /home/*/.profile /home/*/.bash_profile /root/.bashrc /root/.profile; do
    [ -f "$rc" ] && grep -qE '\.cache/\.[0-9a-f]{6,}' "$rc" || continue
    cp -a "$rc" "$EV/$(echo "$rc" | tr / _)"; sed -i -E '/\.cache\/\.[0-9a-f]{6,}/ s/^/# disabled by PSF (evidence kept) # /' "$rc"; echo "  start-up line disabled in $rc"
  done
  ps -eo pid=,user=,comm=,args= | awk '$3 ~ /^(redis-server|kworkerds|xmrig|kdevtmpfsi|kinsing)$/ && $2 != "redis"' > "$EV/suspicious-processes.txt" || true
  while read -r pid _; do ls -l "/proc/$pid/exe" >> "$EV/suspicious-processes.txt" 2>&1 || true; kill -KILL "$pid" 2>/dev/null && echo "  stopped suspicious process $pid"; done < <(awk '{print $1}' "$EV/suspicious-processes.txt")
  for u in psfuser psfadmin root; do crontab -l -u "$u" > "$EV/$u.crontab" 2>/dev/null || true; done
  crontab -r -u psfuser 2>/dev/null || true
  systemctl stop pm2-psfuser 2>/dev/null || true
  pkill -KILL -u psfuser 2>/dev/null || true
  command -v ufw >/dev/null && ufw deny out to 45.153.34.148 >/dev/null 2>&1 || true
  echo "psfuser's crontab removed, its processes stopped, 45.153.34.148 blocked. Evidence kept in $EV (give it to IT/AOS)."
  echo "This does NOT clean the server. It only stops it serving and calling out until it is reinstalled."
  ;;
off)
  [ -f "$STATE" ] || { echo "Maintenance is not on"; exit 0; }
  BK=$(cat "$STATE"); rm -rf $NGX && cp -a "$BK" $NGX && rm -f "$STATE"
  nginx -t && { systemctl reload nginx 2>/dev/null || nginx -s reload; } && echo "MAINTENANCE OFF: nginx is as it was before (from $BK)"
  ;;
status)
  [ -f "$STATE" ] && echo "maintenance ON (backup $(cat "$STATE"))" || echo "maintenance OFF"
  [ -f "$STATE" ] && [ -f $WWW/_maint/state.json ] && echo "  page: $(cat $WWW/_maint/state.json)"
  for d in $DOMAINS; do printf '  %-22s ' "$d"; curl -sk --noproxy '*' -o /dev/null -w '%{http_code}\n' --resolve "$d:443:127.0.0.1" "https://$d/" || echo "no answer"; done
  ;;
*) sed -n 2,15p "$0"; exit 1 ;;
esac
