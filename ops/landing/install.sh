#!/usr/bin/env bash
# PSF landing page on the VPS. Run as psfadmin from the repo root:
#   sudo bash ops/landing/install.sh install     copy page, inquiry service, nginx files (site stays as it is)
#   sudo bash ops/landing/install.sh on          psf.org.rw serves the landing page
#   sudo bash ops/landing/install.sh off         psf.org.rw goes back to the Next.js site (05-psf-apex.conf)
#   sudo bash ops/landing/install.sh accounts-on   accounts.psf.org.rw shows the maintenance page (503)
#   sudo bash ops/landing/install.sh accounts-off  accounts.psf.org.rw back to the staff dashboard
#   sudo bash ops/landing/install.sh status
#   sudo bash ops/landing/install.sh export      inquiries as CSV on stdout
set -euo pipefail
R="${ROOT:-}"
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WWW="$R/var/www/psf-landing"
APP="$R/opt/psf-landing"
DATA="$R/var/lib/psf"
NGX="$R/etc/nginx"
UNIT="$R/etc/systemd/system/psf-landing-inquiry.service"
SVC_USER="${SVC_USER:-psf-landing}"
OPS_USER="${OPS_USER:-psfuser}"
INQ="$R/var/lib/psf-landing"

die(){ echo "error: $*" >&2; exit 1; }
[ -n "$R" ] || [ "$(id -u)" -eq 0 ] || die "run with sudo"

reload_nginx(){
  nginx -t 2>&1 | tail -2
  systemctl reload nginx
}

swap_site(){
  local enable="$1" disable="$2"
  [ -f "$NGX/sites-available/$enable" ] || die "$enable not found in sites-available"
  rm -f "$NGX/sites-enabled/$disable"
  ln -sfn "$NGX/sites-available/$enable" "$NGX/sites-enabled/$enable"
  if ! nginx -t >/dev/null 2>&1; then
    rm -f "$NGX/sites-enabled/$enable"
    ln -sfn "$NGX/sites-available/$disable" "$NGX/sites-enabled/$disable"
    nginx -t
    die "nginx rejected $enable; previous site restored"
  fi
  systemctl reload nginx
}

install_files(){
  [ -f "$SRC/landing/index.html" ] || die "ops/landing/index.html missing (run: python3 ops/landing/build.py)"
  [ -f "$SRC/nginx/snippets/psf-landing-headers.conf" ] || die "headers snippet missing (run: python3 ops/landing/build.py)"
  local ts; ts=$(date +%Y%m%d-%H%M%S)
  install -d -m 755 "$WWW" "$APP" "$NGX/snippets" "$NGX/conf.d" "$NGX/sites-available" "$(dirname "$UNIT")"
  [ -f "$WWW/index.html" ] && ! cmp -s "$WWW/index.html" "$SRC/landing/index.html" && cp -a "$WWW/index.html" "$WWW/index.html.bak-$ts"
  install -m 644 "$SRC/landing/index.html" "$WWW/index.html"
  install -m 755 "$SRC/landing/inquiry_server.py" "$APP/inquiry_server.py"
  id "$SVC_USER" >/dev/null 2>&1 || useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin "$SVC_USER"
  install -d -m 755 -o "$OPS_USER" -g "$OPS_USER" "$DATA" "$DATA/maint"
  install -d -m 700 -o "$SVC_USER" -g "$SVC_USER" "$INQ"
  install -m 644 "$SRC/nginx/snippets/psf-maintenance.conf" "$NGX/snippets/psf-maintenance.conf"
  install -m 644 "$SRC/nginx/snippets/psf-landing-headers.conf" "$NGX/snippets/psf-landing-headers.conf"
  install -m 644 "$SRC/nginx/snippets/psf-proxy.conf" "$NGX/snippets/psf-proxy.conf"
  install -m 644 "$SRC/nginx/conf.d/psf-map.conf" "$NGX/conf.d/psf-map.conf"
  install -m 644 "$SRC/nginx/conf.d/psf-ratelimit.conf" "$NGX/conf.d/psf-ratelimit.conf"
  install -m 644 "$SRC/nginx/sites/05-psf-landing.conf" "$NGX/sites-available/05-psf-landing.conf"
  install -m 644 "$SRC/systemd/psf-landing-inquiry.service" "$UNIT"
  systemctl daemon-reload
  systemctl enable --now psf-landing-inquiry.service
  systemctl restart psf-landing-inquiry.service
  reload_nginx
  echo "installed. site unchanged; run: sudo bash ops/landing/install.sh on"
}

landing_on(){
  swap_site 05-psf-landing.conf 05-psf-apex.conf
  echo "psf.org.rw -> landing page"
}

landing_off(){
  swap_site 05-psf-apex.conf 05-psf-landing.conf
  echo "psf.org.rw -> Next.js site"
}

ACC="$NGX/sites-available/10-accounts.conf"
INC="include /etc/nginx/snippets/psf-maintenance.conf;"

accounts_on(){
  [ -f "$ACC" ] || die "10-accounts.conf not found"
  [ -f "$NGX/snippets/psf-maintenance.conf" ] || die "run install first"
  if ! grep -qF "$INC" "$ACC"; then
    [ "$(grep -c 'include /etc/nginx/snippets/security-headers.conf;' "$ACC")" -eq 1 ] || die "cannot find a single security-headers include in 10-accounts.conf; add '$INC' by hand"
    cp -a "$ACC" "$ACC.bak-$(date +%Y%m%d-%H%M%S)"
    sed -i "s#^\([[:space:]]*\)include /etc/nginx/snippets/security-headers.conf;#&\n\1$INC#" "$ACC"
  fi
  touch "$DATA/maintenance.on"
  chown "$OPS_USER:$OPS_USER" "$DATA/maintenance.on"
  if ! nginx -t >/dev/null 2>&1; then
    rm -f "$DATA/maintenance.on"
    nginx -t
    die "nginx rejected 10-accounts.conf; restore it from the .bak file"
  fi
  systemctl reload nginx
  echo "accounts.psf.org.rw -> maintenance page"
}

accounts_off(){
  rm -f "$DATA/maintenance.on"
  echo "accounts.psf.org.rw -> staff dashboard (snippet stays; toggle with tools/maintenance.sh)"
}

status(){
  local mode=unknown
  [ -L "$NGX/sites-enabled/05-psf-landing.conf" ] && mode=landing
  [ -L "$NGX/sites-enabled/05-psf-apex.conf" ] && mode=nextjs
  echo "psf.org.rw mode : $mode"
  echo "inquiry service : $(systemctl is-active psf-landing-inquiry.service 2>/dev/null || true)"
  echo "maintenance flag: $([ -f "$DATA/maintenance.on" ] && echo on || echo off)"
  echo "inquiries stored: $( [ -f "$INQ/inquiries.jsonl" ] && wc -l < "$INQ/inquiries.jsonl" || echo 0)"
}

case "${1:-}" in
  install) install_files ;;
  on) landing_on ;;
  off) landing_off ;;
  accounts-on) accounts_on ;;
  accounts-off) accounts_off ;;
  status) status ;;
  export) PSF_INQUIRY_DIR="$INQ" python3 "$APP/inquiry_server.py" export ;;
  *) sed -n '2,9p' "$0"; exit 1 ;;
esac
