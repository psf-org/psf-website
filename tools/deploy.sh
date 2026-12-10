#!/usr/bin/env bash
# Update the server to the latest commit of a branch and restart what changed.
#   bash tools/deploy.sh                 # latest origin/main
#   bash tools/deploy.sh rev/revamp      # latest commit of another branch
#   bash tools/deploy.sh main --all      # rebuild and restart everything, even if nothing changed
#   bash tools/deploy.sh main --at 1a2b3c4   # put the server on an earlier commit (rollback)
# Server (psf-base): run "sudo psf deploy" (it builds as psfapp, then restarts the systemd services and runs the smoke
# test). Laptop or an old pm2 server: run it directly.
# .env files, uploads and backups are not in git and are never touched.
set -euo pipefail
BRANCH=main; ALL=0; AT=""
while [ $# -gt 0 ]; do
  case "$1" in
    --all) ALL=1 ;;
    --at) AT=${2:?commit after --at}; shift ;;
    -h|--help) sed -n 2,8p "$0"; exit 0 ;;
    *) BRANCH=$1 ;;
  esac
  shift
done
cd "$(dirname "$0")/.."
PNPM="npx -y pnpm@9.15.4"
say(){ printf '\n\033[1;32m== %s\033[0m\n' "$*"; }
die(){ printf '\n\033[1;31m%s\033[0m\n' "$*"; exit 1; }

[ -f api/.env ] || die "api/.env is missing. Copy api/.env.example to api/.env and fill it in first."

say "Fetching origin/$BRANCH"
git fetch --prune origin
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  git status --short --untracked-files=no
  die "Tracked files were edited on the server. Make the change on the laptop and push it, then run: git checkout -- . && bash tools/deploy.sh $BRANCH"
fi
OLD=$(git rev-parse --short HEAD)
TARGET=${AT:-origin/$BRANCH}
git rev-parse -q --verify "$TARGET^{commit}" >/dev/null || die "Unknown commit or branch: $TARGET"
git checkout -q -B "$BRANCH" "$TARGET"
NEW=$(git rev-parse --short HEAD)
echo "$OLD → $NEW"
if [ "$OLD" = "$NEW" ] && [ "$ALL" = 0 ]; then echo "Already on $NEW. Nothing to do (use --all to rebuild anyway)."; exit 0; fi
CHANGED=$(git diff --name-only "$OLD" "$NEW" 2>/dev/null || true)
changed(){ [ "$ALL" = 1 ] || echo "$CHANGED" | grep -qE "$1"; }

say "API"
if [ ! -x api/.venv/bin/python ]; then
  if command -v uv >/dev/null; then uv venv -q --seed -p 3.12 api/.venv; else python3.12 -m venv api/.venv; fi; ALL_PIP=1
else ALL_PIP=0; fi
if [ "$ALL_PIP" = 1 ] || changed '^api/requirements'; then api/.venv/bin/pip install -q -r api/requirements.txt; else echo "packages unchanged"; fi
(cd api && .venv/bin/python -c "import app.main") || die "The API does not import (see the error above). Nothing was restarted. Roll back: bash tools/deploy.sh $BRANCH --at $OLD"

say "Production settings"     # GUIDE-026U: never build the live site with a localhost address in its settings
if [ -f tools/prod_check.py ]; then api/.venv/bin/python tools/prod_check.py --env-only || die "A settings file points at localhost (above). Fix it (server: sudo psf env), then deploy again. Nothing was changed."; fi

say "Database migrations"
api/.venv/bin/python tools/migrate.py up

BUILD=()
for app in web web-apex; do changed "^$app/" && BUILD+=("$app"); done
MAINT=0
# GUIDE-029: when the maintenance page is already on (planned work), leave it on: never switch it off at the end
if [ ${#BUILD[@]} -gt 0 ] && [ -d /var/lib/psf ] && [ -w /var/lib/psf ] && [ ! -f /var/lib/psf/maintenance.on ]; then bash tools/maintenance.sh on --for 10m --message "Installing an update. The website is back in a few minutes."; MAINT=1; fi
trap '[ "$MAINT" = 1 ] && bash tools/maintenance.sh off' EXIT
for app in "${BUILD[@]}"; do
  say "Building $app"
  if [ ! -d "$app/node_modules" ] || changed "^$app/(package.json|pnpm-lock.yaml)"; then (cd "$app" && $PNPM install --frozen-lockfile); fi
  (cd "$app" && $PNPM build)
done
[ ${#BUILD[@]} -eq 0 ] && echo "No front-end changes: builds skipped."

say "Restarting"
RESTART=()
changed '^(api/|tools/migrate.py)' && RESTART+=(psf-api)
for app in "${BUILD[@]}"; do [ "$app" = web ] && RESTART+=(accounts-web) || RESTART+=(psf-web); done
if [ -n "${PSF_RESTART_FILE:-}" ]; then
  # psf-base: systemd services are restarted by "psf deploy" (root), which also turns maintenance off and runs smoke.
  printf '%s\n' "${RESTART[@]}" > "$PSF_RESTART_FILE"
  [ "$MAINT" = 1 ] && echo "#maint" >> "$PSF_RESTART_FILE"   # psf deploy (root) switches maintenance off after the restart
  trap - EXIT
  echo "Built $NEW (previous: $OLD). To restart: ${RESTART[*]:-nothing}"
  exit 0
fi
if ! pm2 describe psf-api >/dev/null 2>&1; then
  pm2 start ops/pm2/ecosystem.config.cjs && pm2 save
elif [ ${#RESTART[@]} -gt 0 ]; then
  for name in "${RESTART[@]}"; do pm2 reload "$name" --update-env; done
else
  echo "Nothing to restart."
fi
sleep 4
[ "$MAINT" = 1 ] && bash tools/maintenance.sh off && MAINT=0

say "Smoke test"
bash tools/smoke.sh prod || die "Smoke test failed. Roll back with: bash tools/deploy.sh $BRANCH --at $OLD"
echo "Deployed $NEW (previous: $OLD)"
