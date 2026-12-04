#!/usr/bin/env bash
# Branded pages for PSF sub-domains whose app is not live yet (GUIDE-024): booking., ai., members.
# Kept active (valid HTTPS, PSF look) instead of a blank page. Run by ops/nginx/install.sh; safe to run again.
set -euo pipefail
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT=/var/www/psf-placeholder
LOGO="$SRC/../../web-apex/public/logo/logo-icon.png"
page(){ # host title lead
  install -d -m 755 "$ROOT/$1"
  sed -e "s|{{HOST}}|$1|g" -e "s|{{TITLE}}|$2|g" -e "s|{{LEAD}}|$3|g" "$SRC/template.html" > "$ROOT/$1/index.html"
  [ -f "$LOGO" ] && install -m 644 "$LOGO" "$ROOT/$1/logo-icon.png"
  printf 'User-agent: *\nDisallow: /\n' > "$ROOT/$1/robots.txt"
}
page booking.psf.org.rw "Expo stand booking" "Book your stand at the Rwanda International Trade Fair and the provincial expos. Online booking opens here soon; until then, contact the PSF Expo team."
page ai.psf.org.rw "PSF AI services" "Smart answers and tools for Rwandan businesses, built on PSF knowledge. Coming soon. Meanwhile, ask the assistant on psf.org.rw."
page members.psf.org.rw "PSF Members" "The members' space: certificates, membership status and services for PSF members. Coming soon. Meanwhile, see Membership on psf.org.rw."
chmod -R a+rX "$ROOT"
echo "placeholder pages: $(ls "$ROOT" | tr '\n' ' ')"
