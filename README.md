# PSF Platform (One-PSF)

Private Sector Federation Rwanda: staff accounts, public website and shared services.

| Folder | What it is | Runs as | Port |
|---|---|---|---|
| `api/` | FastAPI backend, Python 3.12, PostgreSQL | `psf-api` (pm2) | 8000 |
| `web/` | Staff dashboard, accounts.psf.org.rw, Next.js 15.5 | `accounts-web` (pm2) | 3000 |
| `web-apex/` | Public site, psf.org.rw, Next.js 15.5 | `psf-web` (pm2) | 3001 |
| `ops/` | Server config kept in git: nginx, systemd, landing page | installed by psfadmin | |
| `tools/` | Operator scripts: smoke test, maintenance switch, triage | psfuser / psfadmin | |

## Server roles

- **psfadmin** (sudo): apt, nginx, certificates, systemd units, PostgreSQL roles, firewall. Runs `ops/landing/install.sh`.
- **psfuser** (no sudo): git, builds, pm2, migrations, `tools/maintenance.sh`, `tools/smoke.sh`. Never in the `sudo`, `docker`, `adm` or `lxd` groups.

## Landing page while the platform is rebuilt

```bash
python3 ops/landing/build.py
sudo bash ops/landing/install.sh install
sudo bash ops/landing/install.sh on
sudo bash ops/landing/install.sh status
sudo bash ops/landing/install.sh export > inquiries.csv
sudo bash ops/landing/install.sh off
```

Edit `ops/landing/index.template.html`, never `index.html`: the build inlines the fonts and regenerates the page's security headers (`ops/nginx/snippets/psf-landing-headers.conf`).

## Rules

- Secrets live only in `.env` files on the machine. Only `*.example` files are committed.
- Database dumps, cookies and uploads never enter git (see `.gitignore`).
- Position codes follow `^(EX|DR|HD|OF|RM|DM|BD)[0-9]{2}$`; the map from old codes is `api/data/position_code_map.csv`.
