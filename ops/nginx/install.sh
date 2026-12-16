#!/usr/bin/env bash
# nginx for the PSF sites on a clean server. Run as psfadmin from the repository root:
#   sudo bash ops/nginx/install.sh            install snippets and sites, enable psf.org.rw + accounts, test, reload
#   sudo bash ops/nginx/install.sh check      only test the configuration
# Needs the certificates in /etc/ssl/managed/live/<domain>/{fullchain,privkey}.pem for psf.org.rw, www.psf.org.rw and
# accounts.psf.org.rw (see the Step 8 guide, §6c). Any change that nginx rejects is rolled back.
set -euo pipefail
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NGX=/etc/nginx
die(){ echo "error: $*" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || die "run with sudo"
command -v nginx >/dev/null || die "nginx is not installed (sudo apt install nginx)"

if [ "${1:-}" = check ]; then nginx -t; exit; fi

for d in psf.org.rw www.psf.org.rw accounts.psf.org.rw booking.psf.org.rw; do
  [ -f "/etc/ssl/managed/live/$d/fullchain.pem" ] && [ -f "/etc/ssl/managed/live/$d/privkey.pem" ] \
    || die "certificate for $d not found in /etc/ssl/managed/live/$d/"
done
[ -f "$SRC/snippets/psf-landing-headers.conf" ] || die "run first: python3 ops/landing/build.py"

BK="/root/nginx-backup-$(date +%Y%m%d-%H%M%S)"
cp -a "$NGX" "$BK"
install -d -m 755 /var/www/letsencrypt /var/www/psf-landing "$NGX/snippets" "$NGX/conf.d" "$NGX/sites-available" "$NGX/sites-enabled"
install -d -m 755 -o "${APP_USER:-psfapp}" -g "${APP_USER:-psfapp}" /var/lib/psf /var/lib/psf/maint
for f in "$SRC"/snippets/*.conf; do install -m 644 "$f" "$NGX/snippets/"; done
for f in "$SRC"/conf.d/*.conf; do
  # GUIDE-031: keep the chosen main address (sudo psf www on|off) when nginx is reinstalled
  [ "$(basename "$f")" = psf-canonical.conf ] && [ -f "$NGX/conf.d/psf-canonical.conf" ] && continue
  install -m 644 "$f" "$NGX/conf.d/"
done
for f in "$SRC"/sites/*.conf; do install -m 644 "$f" "$NGX/sites-available/"; done
if [ ! -s /proc/net/if_inet6 ]; then
  sed -i '/listen \[::\]/d' "$NGX"/sites-available/0*-psf-*.conf "$NGX"/sites-available/10-accounts.conf \
    "$NGX"/sites-available/20-psf-placeholders.conf "$NGX"/sites-available/00-default.conf
  echo "IPv6 is off on this server: IPv6 listen lines left out"
fi
[ -f /var/www/psf-landing/index.html ] || install -m 644 "$SRC/../landing/index.html" /var/www/psf-landing/index.html
bash "$SRC/../placeholder/install.sh"
rm -f "$NGX/sites-enabled/default" "$NGX/sites-enabled/05-psf-landing.conf"
ln -sfn "$NGX/sites-available/00-default.conf" "$NGX/sites-enabled/00-default.conf"
ln -sfn "$NGX/sites-available/20-psf-placeholders.conf" "$NGX/sites-enabled/20-psf-placeholders.conf"
ln -sfn "$NGX/sites-available/05-psf-apex.conf" "$NGX/sites-enabled/05-psf-apex.conf"
ln -sfn "$NGX/sites-available/10-accounts.conf" "$NGX/sites-enabled/10-accounts.conf"
if ! nginx -t; then
  rm -rf "$NGX" && cp -a "$BK" "$NGX"
  die "nginx rejected the configuration; the previous one is back (copy in $BK)"
fi
systemctl reload nginx
echo "nginx ready: psf.org.rw -> :3001, accounts.psf.org.rw -> :3000, /api/v1 -> :8000, /uploads from disk;"
echo "booking/ai/members -> branded pages; unknown names -> dropped. Backup: $BK"
