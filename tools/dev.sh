#!/usr/bin/env bash
# [LAPTOP] Start the API, the staff dashboard and the public site together in ONE terminal. Ctrl+C stops all three.
#   bash tools/dev.sh            # API :8000, dashboard :3000, public site :3001 (dev mode, reload on save)
#   bash tools/dev.sh --check    # only checks that everything needed is there
# Each line of output starts with [api], [web] or [apex]. Logs also go to /tmp/psf-dev-<app>.log.
set -uo pipefail
cd "$(dirname "$0")/.."
PNPM="npx -y pnpm@9.15.4"
fail=0
need(){ [ -e "$1" ] || { echo "missing: $1 ($2)"; fail=1; }; }
need api/.venv/bin/uvicorn "python3.12 -m venv api/.venv && api/.venv/bin/pip install -r api/requirements-dev.txt"
need api/.env "cp api/.env.example api/.env and fill it"
need web/.env.local "cp web/.env.local.example web/.env.local"
need web-apex/.env.local "cp web-apex/.env.local.example web-apex/.env.local"
need web/node_modules "(cd web && $PNPM install)"
need web-apex/node_modules "(cd web-apex && $PNPM install)"
for p in 8000 3000 3001; do
  if (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null; then echo "port $p is already in use (another copy running?)"; fail=1; fi
done
api/.venv/bin/python tools/migrate.py check >/dev/null 2>&1 || { echo "database migrations pending: api/.venv/bin/python tools/migrate.py up"; fail=1; }
[ "$fail" = 0 ] || exit 1
[ "${1:-}" = "--check" ] && { echo "ready"; exit 0; }

pids=()
run(){ # run NAME DIR CMD...
  local name=$1 dir=$2; shift 2
  ( cd "$dir" && exec "$@" ) > >(tee "/tmp/psf-dev-$name.log" | sed -u "s/^/[$name] /") 2>&1 &
  pids+=($!)
}
stop(){ echo; echo "stopping…"; kill "${pids[@]}" 2>/dev/null; pkill -P $$ 2>/dev/null; wait 2>/dev/null; exit 0; }
trap stop INT TERM
run api api .venv/bin/uvicorn app.main:app --reload --port 8000
run web web $PNPM dev
run apex web-apex $PNPM dev
echo "API http://localhost:8000/api/v1/health · dashboard http://localhost:3000 · public site http://localhost:3001   (Ctrl+C stops all)"
wait
