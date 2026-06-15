#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
[ -d .venv ] && source .venv/bin/activate
exec uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
