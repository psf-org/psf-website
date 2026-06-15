# PSF Accounts

Central identity service for the Private Sector Federation of Rwanda.

## Layout
- `api/` — FastAPI backend (Python 3.12, SQLAlchemy 2 async, PostgreSQL 16)
- `web/` — Next.js 15 frontend (JavaScript, App Router)
- `docs/` — Architecture and deployment notes

## Quick start

Backend:

cd api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python scripts/seed_first_admin.py
./run.sh


Frontend (Phase 14.3+):

cd web
pnpm install
cp .env.local.example .env.local
pnpm dev

## URLs (local dev)
- API:  http://127.0.0.1:8000
- Web:  http://localhost:3000
- API docs: http://127.0.0.1:8000/api/docs
