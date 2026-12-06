#!/usr/bin/env bash
# Small "coming soon" pages for the PSF sub-domains whose app is not live yet (GUIDE-024, GUIDE-028).
# ONE template (template.html) → one copy per site folder, so each future site starts from its own folder:
#   booking.psf.org.rw → psf-booking     members.psf.org.rw → psf-members     ai.psf.org.rw → ai-engine
# Page:  /var/www/psf-sites/<folder>/index.html   (nginx picks the folder from the name: conf.d/psf-sites.conf)
# App:   /opt/apps/<folder>/  reserved for the real app later (own service user, own port, own nginx file).
# The page shows the PSF card and goes to https://psf.org.rw after 15 seconds. Run by ops/nginx/install.sh; safe to rerun.
set -euo pipefail
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT=/var/www/psf-sites
LOGO="$SRC/../../web-apex/public/logo/logo-icon.png"
page(){ # folder host title lead
  install -d -m 755 "$ROOT/$1"
  sed -e "s|{{HOST}}|$2|g" -e "s|{{TITLE}}|$3|g" -e "s|{{LEAD}}|$4|g" "$SRC/template.html" > "$ROOT/$1/index.html"
  [ -f "$LOGO" ] && install -m 644 "$LOGO" "$ROOT/$1/logo-icon.png"
  printf 'User-agent: *\nDisallow: /\n' > "$ROOT/$1/robots.txt"
  if [ ! -d "/opt/apps/$1" ]; then
    install -d -m 755 "/opt/apps/$1"
    printf 'Reserved for %s (the real app). Until it exists, %s shows %s/%s/index.html.\n' "$2" "$2" "$ROOT" "$1" > "/opt/apps/$1/README.txt"
  fi
}
page psf-booking booking.psf.org.rw "Expo stand booking" "Book your stand at the Rwanda International Trade Fair and the provincial expos. Online booking opens here soon; until then, contact the PSF Expo team."
page psf-members members.psf.org.rw "PSF Members" "The members' space: certificates, membership status and services for PSF members. Coming soon. Meanwhile, see Membership on psf.org.rw."
page ai-engine ai.psf.org.rw "PSF AI services" "Smart answers and tools for Rwandan businesses, built on PSF knowledge. Coming soon. Meanwhile, ask the assistant on psf.org.rw."
rm -rf /var/www/psf-placeholder   # old layout (one folder per host name), replaced by the folders above
chmod -R a+rX "$ROOT"
echo "site pages: $(ls "$ROOT" | tr '\n' ' ')· apps reserved in /opt/apps: psf-booking psf-members ai-engine"
