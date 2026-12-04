#!/usr/bin/env bash
# Open psql on the website databases with the address and password from api/.env (laptop or server), so you never
# type a password or copy a URL by hand. Run from the repository folder (server: sudo psf app bash tools/psql.sh accounts).
#   bash tools/psql.sh apex                                   # interactive, psf_apex (articles, events, inbox …)
#   bash tools/psql.sh accounts                               # interactive, psf_accounts (staff, SMS, access …)
#   bash tools/psql.sh apex -v slug=… -f tools/set_publish_meta.sql      # any psql options after the name
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in apex) key=APEX_DATABASE_URL ;; accounts) key=DATABASE_URL ;; *) sed -n 2,7p "$0"; exit 2 ;; esac
shift
[ -f api/.env ] || { echo "api/.env not found: run this from the psf-website / psf-site folder"; exit 1; }
# first exact line only; "postgresql+asyncpg://" / "+psycopg://" → "postgresql://"; quotes removed
url=$(grep -E "^${key}=" api/.env | head -1 | cut -d= -f2- | sed -E 's/^"//; s/"$//; s/^postgresql\+[a-z0-9]+:/postgresql:/')
[ -n "$url" ] || { echo "$key is missing in api/.env"; exit 1; }
exec psql "$url" -v ON_ERROR_STOP=1 "$@"
