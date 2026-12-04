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

## Branches and deploying (how a change reaches psf.org.rw)

1. **Laptop**: `git switch -c feat/<short-name>` (or `fix/…`; Gad's own work can stay on `rev/revamp`). Change, then test:
   `cd api && .venv/bin/pytest -q && cd ..`, `(cd web && npx -y pnpm@9.15.4 build)`, `(cd web-apex && npx -y pnpm@9.15.4 build)`.
2. `bash tools/git_sync.sh` (check) then `bash tools/git_sync.sh --push -m "feat: what changed"`. It never commits
   node_modules, .next, `__pycache__`, `.env`, dumps or uploads, and the pre-commit hook (`tools/hooks/pre-commit`,
   switched on by git_sync) refuses them in a normal `git commit` too.
3. **Approve**: open a pull request on GitHub (`feat/…` → `main`); a reviewer approves and merges. Gad can release
   directly: `bash tools/git_sync.sh --release -m "…"` (merges into `main`, tags `release-<date>`).
4. **Server**: `psf-autodeploy.timer` sees the new `main` within 3 minutes and runs `tools/deploy.sh`: pull, install
   what changed, migrate, rebuild only the app that changed (maintenance page meanwhile), restart, smoke test. If the API
   does not import, nothing is restarted; if the smoke test fails, the log prints the one rollback command
   (`journalctl -u psf-autodeploy -n 50`). By hand: `bash tools/deploy.sh`; back to a release: `bash tools/deploy.sh main --at release-<date>`.

Content (articles, banners, events, staff) never goes through git: it is edited in the dashboard and is live at once.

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
`--push -m "…"` makes one clean commit on top of GitHub's copy of your branch and pushes it; `--release` also merges into
main and tags. It stops if a source file would be deleted from GitHub (add `--allow-delete` when that is intended) and
takes the three `.env*.example` files back from GitHub if they are missing locally.

## New server in one script

`ops/server/bootstrap.sh` (psfadmin, sudo) sets up a clean Ubuntu 24.04 server: `all <data archive>`, then `certs` once
DNS points at it, then `timers`; `check` shows what is done. Every step can be re-run safely.

## Certificates and "the site does not open on the office Wi-Fi"

Free certificates: `bootstrap.sh certs` (Let's Encrypt, renew themselves). Paid AOS wildcard: `ops/ssl/aos-cert.sh`
(`csr` → AOS → `check` → `install`; `rollback`, `status`, `expiry`). Network problems: run `bash ops/ssl/site-check.sh`
on a laptop on the office Wi-Fi and on a phone hotspot; it names the cause (internal DNS, NAT hairpin, IPv6, chain, SSL inspection).

## Step 12 tools

| Task | Command |
|---|---|
| Free certificate check/repair (any server) | `sudo bash ops/ssl/free-ssl.sh status` · `fix` · `renew` |
| Staff set their own password by SMS link | `api/.venv/bin/python tools/send_setup_links.py --email x@psf.org.rw --apply` (server) |
| Move an article to its real date / author | `psql … -v slug=… -v "date=YYYY-MM-DD HH:MM" [-v author_id=… -v "author_name=…"] -f tools/set_publish_meta.sql` |
| 2026 exhibitions + NBF 10 Dec | `psql … -v author_id=… -v "author_name=…" -f tools/expos_2026.sql` |
| Empty test SMS / mails / feedback / news / views | `bash tools/clear_data.sh [sms mails feedback news views] [--apply]` (backup first) |
| Assistant memory from site content | `api/.venv/bin/python tools/ai_refresh.py` (nightly timer `psf-ai-refresh`) |

## Staff passwords

Imported staff have no usable password (there is no shared default). `api/.venv/bin/python tools/issue_passwords.py`
lists who never signed in; `--apply` gives each a one-time password (private list in `~/psf-private`, `--sms` texts them);
they choose their own at first sign-in. One person: Dashboard → Staff → Reset password. Owner locked out on the server:
`cd api && .venv/bin/python scripts/break_glass.py <email>` (logged in the audit log).

## Pages in preview

`PREVIEW_MENU_ITEMS` / `PREVIEW_USERS` in `api/.env`: pages still being finished (System & security, HR insights, Poster
studio, Top bar, Banners, Programs) show only for `gad`. Remove a key to open that page to everyone with the privilege.
HR insights need the `hr_insights` privilege (HR positions); HR can share them with the CEO for 1–30 days from that page.

## Emergency maintenance page (any server)

`ops/emergency/maintenance-now.sh on|off|status|contain` (psfadmin, sudo): all PSF domains answer a static 503 page,
the previous nginx configuration is kept and restored by `off`. `contain` is for the old infected server only.

## nginx on a new server

`sudo bash ops/nginx/install.sh` installs the sites for psf.org.rw and accounts.psf.org.rw (API on /api/v1, uploads served from disk, maintenance switch built in) and rolls back if nginx rejects them.

## Rules

- Secrets live only in `.env` files on the machine. Only `*.example` files are committed.
- Database dumps, cookies, uploads and staff lists never enter git (see `.gitignore`); keep them in `~/psf-private`.
- Content (news, photos, staff profiles) lives in the databases and `api/uploads/`, not in git: it moves with a database dump and the uploads folder.

## Step 13 tools

| Task | Command |
|---|---|
| psql on a website database without typing a password (laptop or server) | `bash tools/psql.sh apex` · `bash tools/psql.sh accounts` · `bash tools/psql.sh apex -f tools/set_publish_meta.sql -v …` |
| Is this server clean enough for real data? | `sudo bash bootstrap.sh preflight` (also run first by `all` and `data`) |
| Private PSF AI (Ollama, local only, no internet for the model) | `sudo bash bootstrap.sh ai` |
| Open dashboard pages to staff one by one | Dashboard → Security & system → **Menu rollout** (super admin) |
| Disarm the hidden start-up program on the OLD server (evidence kept) | `sudo bash ~/maintenance-now.sh contain` |

## Step 14 tools (server rebuild)

| Task | Command |
|---|---|
| Full backup of the old server (read-only) | `sudo bash ~/backup-old-server.sh` then on the laptop `bash tools/pull_old_backup.sh` |
| Harden a fresh server | `sudo bash ~/harden.sh` (also part of `bootstrap.sh all`) · check: `sudo bash harden.sh check` |
| Security watch | `sudo psf-watch status` · `report 24h` · `baseline` · `test-alert` |
| Intern sandboxes / child-site backups | `sudo bash ops/server/sandbox.sh add|remove|list|backup-site` |
| One real SMS from the laptop | `cd api && .venv/bin/python ../tools/sms_test.py 07xxxxxxxx "test" --live` |

## Step 15 (GUIDE-025)
| What | Where |
|---|---|
| Fresh local start (logs, SMS, test messages, views) | `bash tools/clear_data.sh start` (counts) then `bash tools/clear_data.sh start --apply` |
| Test SMS from the dashboard (always real, one number) | SMS pages → **Send a test SMS** (`POST /api/v1/admin/sms-status/test`) |
| Gallery cover | Dashboard → Gallery → photo → **Set as cover** (else the first photo) |

## Step 16 (GUIDE-026): psf-base on Ubuntu 26.04
| What | Where |
|---|---|
| Server kit for the bare VM (root only) | laptop: `bash tools/server_kit.sh` → root: `bash psf-kit/base/start.sh` → psfadmin: `start.sh finish` |
| Build the server | `sudo bash ~/psf-kit/server/bootstrap.sh all ~/psf-data-*.tgz`, then `certs`, `timers` |
| Run the server | `sudo psf help` (status, deploy, logs, maint, backup, ssl, grant, audit) |
| Users | psfadmin (sudo) · uploader (limited, `sudo psf grant uploader <h> ops|admin`) · psfapp (service, no login) |
| Apps | systemd: `psf-api` (8000), `psf-accounts` (3000), `psf-web` (3001) |
| Paid SSL | `sudo psf golive` → `sudo psf ssl csr` → AOS → `sudo psf ssl install psf.org.rw.crt psf.org.rw.pem` |
| Staff SMS | `cd api && .venv/bin/python ../tools/staff_sms.py` (preview) · `--file ../tools/sms/staff-02-stories-photos.txt` |
