# PSF Git and Deploy Flow (Reference, 23 Nov 2026)

## 1. Where things are

| Item | Value |
|---|---|
| GitHub | `psf-org/psf-website` (private). History was purged in Nov 2026 with `git filter-repo` and force-pushed. Old clones are on the old history. |
| Laptop repo | `/gadir/psf-apps/psf-website` (fresh clone after the purge). The old `/gadir/psf-apps/psf-accounts` is archived in `~/psf-private/archive/`. Don't use it. |
| Branches | `rev/revamp` = work in progress. `main` = what the server runs. Tag `v2.0.0` = revamp go-live. After go-live: one branch per change (`feat/…`, `fix/…`), merged into `main`. |
| Server repo | `/opt/apps/psf-site`, owned by psfuser |
| Deploy script | `tools/deploy.sh`, inside the repo. The old `/opt/apps/deploy.sh` is retired. |
| Secrets | Not in git: `api/.env`, `web/.env.local`, `web-apex/.env.local`. Only the `*.example` files are committed. |

## 2. Laptop → GitHub

```bash
cd /gadir/psf-apps/psf-website
git switch rev/revamp
git status --short
git fetch origin && git status -sb
(cd api && .venv/bin/python -c "import app.main" && echo "API imports OK")
cd api && .venv/bin/pytest -q && .venv/bin/ruff check . ../tools && cd ..
(cd web && npx -y pnpm@9.15.4 install && npx -y pnpm@9.15.4 build)
(cd web-apex && npx -y pnpm@9.15.4 install && npx -y pnpm@9.15.4 build)
python3 tools/tree_check.py | tail -n 1
```

Commit in groups, always from the repo root:

```bash
git add -A api/migrations tools/migrate.py && git commit -m "chore(db): …"
git add -A api && git commit -m "feat(api): …"
git add -A web && git commit -m "feat(web): …"
git add -A web-apex && git commit -m "feat(web-apex): …"
git add -A tools ops && git commit -m "chore(ops): …"
git status --short
git push -u origin rev/revamp
```

Release to `main`:

```bash
git switch main && git pull --ff-only
git merge --no-ff rev/revamp -m "Merge …"
git push origin main --tags
git switch rev/revamp
```

## 3. GitHub → server (as psfuser)

**Automatic:** the `psf-autodeploy.timer` checks `main` every 3 minutes and runs `tools/deploy.sh`.

**By hand:**

```bash
cd /opt/apps/psf-site
bash tools/deploy.sh
bash tools/deploy.sh main --all
bash tools/deploy.sh main --at <previous-commit>
journalctl -u psf-autodeploy -n 50 --no-pager
bash tools/smoke.sh prod
```

What each line does:
- `bash tools/deploy.sh`: normal deploy of `main`.
- `--all`: rebuilds both sites, needed after a `NEXT_PUBLIC_*` change.
- `--at <previous-commit>`: rollback; every deploy prints the previous commit.
- `journalctl …`: the autodeploy log.
- `smoke.sh prod`: all lines must say OK.

What `deploy.sh` does, in order:
1. `git fetch --prune`. It stops if tracked files were edited on the server.
2. `git checkout <branch>` + `git reset --hard origin/<branch>`. It never uses `git pull`.
3. `pip install` only if `api/requirements*` changed.
4. `tools/migrate.py up`.
5. Rebuilds only the app that changed, with `npx -y pnpm@9.15.4`. The maintenance page shows during the build.
6. `pm2 reload` from `ops/pm2/ecosystem.config.cjs` (names `psf-api`, `accounts-web`, `psf-web`).
7. Smoke test.

## 4. Errors already fixed (don't repeat them)

| Error seen | Cause | Rule now |
|---|---|---|
| Lockfile rewritten / pnpm "network error 23" / `node:sqlite` missing | Laptop's global pnpm is 11+; VPS Node 20 can't run pnpm 11 | Always `npx -y pnpm@9.15.4 …`. `"packageManager": "pnpm@9.15.4"` in both `package.json` files. `head -1 pnpm-lock.yaml` must show `lockfileVersion: '9.0'`. |
| pnpm 9 refuses to install | `pnpm-workspace.yaml` with an `allowBuilds` block | Never commit `pnpm-workspace.yaml` (it is in `.gitignore`) |
| Deploy hangs on "remove node_modules?" | Interactive pnpm prompt | `CI=true` / `--frozen-lockfile` in the deploy |
| `pnpm not found` for psfuser | pnpm installed as psfadmin, or the installer run inside the project folder | Tools installed as **psfuser** from `~`. `PNPM_HOME` is in psfuser's `~/.profile`. |
| Merge conflicts on the server | `git pull` | Only `git fetch` + `git reset --hard origin/<branch>` |
| Server stayed on an old commit | Commit never pushed | Before deploying, `git status -sb` on the laptop must not say "ahead" |
| `ModuleNotFoundError: No module named 'api'` | `from api.app…` imports | Imports always `from app.…`. Check with `(cd api && .venv/bin/python -c "import app.main")`. |
| `tools/migrate.py: No such file`, 158 files "DIFFERENT" | Steps pasted by hand, some skipped | Apply a whole step with its archive + `apply.sh`. Check with `python3 tools/tree_check.py`. |
| `could not open directory 'web-apex/api/migrations'` | `git add` run inside `web-apex/` | Run git and tools from the repo root |
| `cd /opt/apps/psf-site: No such file` on the laptop | Server command run on the laptop | Respect the labels: [LAPTOP] / [VM-admin] / [VM-user] |
| Secrets and dumps in git history | `.env`, dumps and cookies were committed | History purged + force-pushed. Every old clone is replaced. Secrets rotated on the new server. |
| Next.js remote-code-execution (CVE-2025-55182/66478) | `web` on Next 15.0.3 + React RC | `next 15.5.28`, `react 19.2.9`, pinned |
| Old env value still live after editing `.env.local` | `NEXT_PUBLIC_*` is baked in at build time | `bash tools/deploy.sh main --all` after any change |
| Deploy refuses: "Tracked files were edited on the server" | Hand edits on the VPS | Make the change on the laptop. On the server: `git checkout -- .` then deploy. |

## 5. Not yet done (Step 8)

1. Apply the Step 8 archive on the laptop (`bash ~/psf-step8/.step8/apply.sh`), then run `tools/migrate.py up` / `check`.
2. Merge into `main` and tag `v2.0.0`.
3. Do the go-live on a clean or reinstalled server: Step 8 §6, and `claude/PSF-VPS-EXISTING-SERVER-AND-DATA-EXPORT.md` §7 if the old system is kept.
4. The old server checkout is on the pre-purge history. Replace it with a fresh clone, or reset it to the new history: `git fetch origin && git reset --hard origin/main`.
