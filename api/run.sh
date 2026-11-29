#!/usr/bin/env bash
# Production start for the API (used by pm2, see ops/pm2/ecosystem.config.cjs).
# On the laptop use:  .venv/bin/uvicorn app.main:app --reload --port 8000
set -e
cd "$(dirname "$0")"
exec .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers "${API_WORKERS:-2}" --proxy-headers --forwarded-allow-ips 127.0.0.1
