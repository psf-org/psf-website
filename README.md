# PSF Platform (One-PSF)

Private Sector Federation Rwanda: staff accounts, public website and shared services.

| Folder | What it is | Runs as | Port |
|---|---|---|---|
| `api/` | FastAPI backend, Python 3.12, PostgreSQL 16 (`psf_accounts`, `psf_apex`) | `psf-api` (pm2) | 8000 |
| `web/` | Staff dashboard, accounts.psf.org.rw, Next.js 15.5 | `accounts-web` (pm2) | 3000 |
| `web-apex/` | Public site, psf.org.rw, Next.js 15.5 | `psf-web` (pm2) | 3001 |
| `ops/` | Server config kept in git: nginx, systemd, pm2, backups, landing page | installed by psfadmin | |
| `tools/` | Operator scripts: deploy, migrations, smoke test, maintenance switch, staff import | psfuser / psfadmin | |

## Laptop setup (once)

```bash
# databases (PostgreSQL superuser)
sudo -u postgres psql -c "CREATE ROLE accounts_app LOGIN PASSWORD 'choose-one'" -c "CREATE ROLE apex_app LOGIN PASSWORD 'choose-one'"
sudo -u postgres psql -c "CREATE DATABASE psf_accounts OWNER accounts_app" -c "CREATE DATABASE psf_apex OWNER apex_app"

cp api/.env.example api/.env              # fill DATABASE_URL, APEX_DATABASE_URL, SECRET_KEY, SIGNING_PEPPER
cp web/.env.local.example web/.env.local
cp web-apex/.env.local.example web-apex/.env.local

python3.12 -m venv api/.venv && api/.venv/bin/pip install -r api/requirements-dev.txt
api/.venv/bin/python tools/migrate.py up                       # builds both databases from 001
(cd api && .venv/bin/python scripts/seed_first_admin.py)        # first super admin, prints a one-time password
(cd web && npx -y pnpm@9.15.4 install) && (cd web-apex && npx -y pnpm@9.15.4 install)
```

Run all three in one terminal: `bash tools/dev.sh` (API :8000, dashboard :3000, public site :3001; Ctrl+C stops all).
Forgot a password: `cd api && .venv/bin/python scripts/reset_password.py you@psf.org.rw`.
Tests: `cd api && .venv/bin/pytest -q` (local databases only, never the server).

## Database changes

New file in `api/migrations/accounts/` or `api/migrations/apex/`, numbered after the last one, plus a `.down.sql`.
`tools/migrate.py up` runs what has not run yet (the deploy does it for you); `status` lists them; `check` exits 1 when something is pending.

## Branches and deploying

- `main` is what runs on psf.org.rw. Work on a branch (`feat/...`, `fix/...`), open a pull request, merge into `main`.
- On the server, as psfuser: `bash tools/deploy.sh` (pulls `main`, installs what changed, migrates, rebuilds only the app that changed, restarts, smoke-tests). Rollback: `bash tools/deploy.sh main --at <previous commit>`.
- Optional: `ops/systemd/psf-autodeploy.timer` checks GitHub every 3 minutes and runs the same deploy when `main` moves, so a merge goes live by itself.

## Server roles

- **psfadmin** (sudo): apt, nginx, certificates, systemd units, PostgreSQL roles, firewall. Runs `ops/landing/install.sh`.
- **psfuser** (no sudo): git, builds, pm2, migrations, `tools/maintenance.sh`, `tools/smoke.sh`. Never in the `sudo`, `docker`, `adm` or `lxd` groups.

## Maintenance page

nginx serves it, so it works even when every app is stopped. It shows a countdown, the current home-page banners and the latest news (copied from the database when switched on), all PSF services, contacts and the question form.

```bash
bash tools/maintenance.sh on --for 45m --message "Upgrading the staff dashboard."   # psfuser; or --until "2026-11-23 18:00"
bash tools/maintenance.sh off
sudo bash ops/landing/install.sh on        # psfadmin: psf.org.rw shows the static page permanently
sudo bash ops/landing/install.sh off       # back to the Next.js site
```

Edit `ops/landing/index.template.html`, never `index.html`: the build inlines the fonts and regenerates the page's security headers (`ops/nginx/snippets/psf-landing-headers.conf`). Then `python3 ops/landing/build.py` and, as psfadmin, `sudo bash ops/landing/install.sh install`.

## Moving data between machines

`bash tools/db_move.sh export` (laptop) makes one archive with both databases and the uploads; `bash tools/db_move.sh import <file>` (server) backs up what is there, restores, migrates and compares every table's row count.

## Old site content (one-off, Step 9)

`tools/content_export.sh` (run on the old server) exports tables as CSV plus every picture they use; `tools/media_clean.py`
re-encodes the pictures; `api/.venv/bin/python tools/legacy_import.py <export folder>` (dry run, then `--apply`) brings
articles (credited to William), partners, board and management photos and bios into today's databases without
overwriting anything. `tools/events_2026.sql` enters the National Business Forum 2026, RITF 2025 and draft 2026 expos.

## Events

Recurring events (RITF, provincial expos, NBF, GBF …) are rows of `event_series` (Dashboard → Events → "+ New recurring
event"). Each has a public page `/events/series/<key>`; RITF also `/events/ritf-expo`. `/events/exhibitions` and
`/events/forums` list what is happening now, coming up and completed (6 per page). "Exact dates not fixed yet" on an event
shows only the month. The event form lists every public page the event will appear on.

## SMS

`SMS_PROVIDER=intouch` + `INTOUCH_SMS_USERNAME` / `INTOUCH_SMS_PASSWORD` in `api/.env` send for real; `log` (laptop default)
only writes to the API log. Test one number: `cd api && .venv/bin/python ../tools/sms_test.py 07XXXXXXXX "Test"`.

## Git hygiene

`bash tools/git_sync.sh` shows what would go to GitHub (never node_modules, .next, __pycache__, .env, dumps, uploads);
`--push` makes one clean commit on top of GitHub's rev/revamp and pushes it; `--release` also merges into main and tags.

## Emergency maintenance page (any server)

`ops/emergency/maintenance-now.sh on|off|status|contain` (psfadmin, sudo): all PSF domains answer a static 503 page,
the previous nginx configuration is kept and restored by `off`. `contain` is for the old infected server only.

## nginx on a new server

`sudo bash ops/nginx/install.sh` installs the sites for psf.org.rw and accounts.psf.org.rw (API on /api/v1, uploads served from disk, maintenance switch built in) and rolls back if nginx rejects them.

## Rules

- Secrets live only in `.env` files on the machine. Only `*.example` files are committed.
- Database dumps, cookies, uploads and staff lists never enter git (see `.gitignore`); keep them in `~/psf-private`.
- Content (news, photos, staff profiles) lives in the databases and `api/uploads/`, not in git: it moves with a database dump and the uploads folder.
