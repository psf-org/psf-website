#!/usr/bin/env bash
# [VM-admin] Take psf.org.rw, www.psf.org.rw and accounts.psf.org.rw offline NOW behind a static maintenance page,
# on ANY server (the old infected psf-prod included), without needing the repository there.
#
#   sudo bash maintenance-now.sh on  [index.html]   # maintenance page for every PSF domain (HTTP 503 + Retry-After)
#   sudo bash maintenance-now.sh contain            # also: stop psfuser's apps and the attacker's jobs (old server only)
#   sudo bash maintenance-now.sh off                # put the previous nginx configuration back
#   sudo bash maintenance-now.sh status
#
# Copy it with the page:   scp ops/emergency/maintenance-now.sh ops/landing/index.html psf-new:~/
# "on" keeps a full copy of /etc/nginx in /root/nginx-before-maintenance-<date> and only touches nginx: no app,
# database or file is changed. Certificates already on the server are reused (Let's Encrypt or /etc/ssl/managed).
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
NGX=/etc/nginx; WWW=/var/www/psf-maintenance; SITE=$NGX/sites-available/00-psf-maintenance.conf
DOMAINS="psf.org.rw www.psf.org.rw accounts.psf.org.rw"
STATE=/root/.psf-maintenance-backup

cert_for(){ # first certificate found for a domain → "fullchain key"
  local d=$1
  for dir in /etc/letsencrypt/live/$d /etc/ssl/managed/live/$d /etc/letsencrypt/live/psf.org.rw /etc/ssl/managed/live/psf.org.rw; do
    [ -f "$dir/fullchain.pem" ] && [ -f "$dir/privkey.pem" ] && { echo "$dir/fullchain.pem $dir/privkey.pem"; return; }
  done
  # last resort: whatever nginx uses today for that name
  nginx -T 2>/dev/null | awk -v d="$d" '/server_name/ && $0 ~ d {f=1} f && /ssl_certificate /{c=$2} f && /ssl_certificate_key/{k=$2; gsub(";","",c); gsub(";","",k); print c, k; exit}'
}

case "${1:-status}" in
on)
  PAGE=${2:-}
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
  for d in $DOMAINS; do printf '  %-22s ' "$d"; curl -sk -o /dev/null -w '%{http_code}\n' --resolve "$d:443:127.0.0.1" "https://$d/" || echo "no answer"; done
  ;;
*) sed -n 2,12p "$0"; exit 1 ;;
esac
