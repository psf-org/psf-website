#!/usr/bin/env bash
# Build the PSF website server (psf-base) on a clean Ubuntu 26.04 (24.04 works too). Run as psfadmin with sudo after
# base/start.sh. Every step checks what is already done and skips it, so you can run any step again.
#
#   [PSFADMIN]  sudo bash ~/psf-kit/server/bootstrap.sh all ~/psf-data-<date>.tgz
#                 preflight → harden → system → db → key → code → env → data → start → web → cli → tune → check
#   then        sudo bash /opt/apps/psf-site/ops/server/bootstrap.sh certs     free Let's Encrypt for the 6 names
#               sudo bash /opt/apps/psf-site/ops/server/bootstrap.sh timers    backups, auto-deploy, watch, SSL guard
#   optional    sudo bash /opt/apps/psf-site/ops/server/bootstrap.sh ai        private assistant model (Ollama)
#   any time    sudo bash /opt/apps/psf-site/ops/server/bootstrap.sh check
#   One step:   sudo bash bootstrap.sh <preflight|harden|system|db|key|code|env|data <tgz>|start|web|cli|tune|certs|timers|ai|check>
#
# Users: psfadmin (you, sudo) · uploader (limited, see "sudo psf help") · psfapp (the website's service user: no
# password, no shell, no SSH; this script and "psf" run things as it). The apps are systemd services:
# psf-api (8000), psf-accounts (3000), psf-web (3001), all on 127.0.0.1 behind nginx.
# Secrets: database passwords are generated here (/root/psf-bootstrap/secrets.env, root only); api/.env gets new
# SECRET_KEY / SIGNING_PEPPER / REVALIDATE_SECRET. Nothing is copied from the old server.
set -Eeuo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
APP_USER=psfapp
APP_HOME=/var/lib/$APP_USER
APP_DIR=${APP_DIR:-/opt/apps/psf-site}
REPO=${REPO:-git@github.com:psf-org/psf-website.git}
REF=${REF:-main}
EMAIL=${CERT_EMAIL:-gadi@psf.org.rw}
PY_VERSION=3.12
UV_PY_DIR=/opt/psf/python
DOMAINS=(psf.org.rw www.psf.org.rw accounts.psf.org.rw booking.psf.org.rw ai.psf.org.rw members.psf.org.rw)
UNITS=(psf-api psf-accounts psf-web)
BOOT=/root/psf-bootstrap; SECRETS=$BOOT/secrets.env
HERE=$(dirname "$(readlink -f "$0")")
PNPM="npx -y pnpm@9.15.4"
G=$'\033[1;32m'; R=$'\033[1;31m'; Y=$'\033[1;33m'; N=$'\033[0m'
say(){ printf '\n%s== %s%s\n' "$G" "$*" "$N"; }
warn(){ printf '%s%s%s\n' "$Y" "$*" "$N"; }
die(){ printf '%sERROR: %s%s\n' "$R" "$*" "$N" >&2; exit 1; }
# run as the website user, in the repository (no login shell: psfapp has none)
pg_q(){ runuser -u postgres -- psql -tAX -d "$1" -c "$2" 2>/dev/null || true; }   # one value from a database, empty on error
as_app(){ (cd "$APP_DIR" 2>/dev/null || cd "$APP_HOME"; runuser -u "$APP_USER" -- env HOME="$APP_HOME" UV_PYTHON_INSTALL_DIR="$UV_PY_DIR" \
  PATH=/usr/local/bin:/usr/bin:/bin bash -c "$*"); }
trap 'printf "%sSTOPPED at line %s: %s (exit %s). Fix it and run the same command again: finished steps are skipped.%s\n" "$R" "$LINENO" "$BASH_COMMAND" "$?" "$N" >&2' ERR
install -d -m 700 "$BOOT"

step_preflight(){
  say "preflight: is this a clean server?"
  local bad=0 f
  flag(){ printf '  %sNOT CLEAN%s  %s\n' "$R" "$N" "$*"; bad=1; }
  for f in /home/*/.cache/.*/run /root/.cache/.*/run /tmp/.*/run /var/tmp/.*/run; do [ -e "$f" ] && flag "hidden program $f"; done
  if grep -qsE '\.cache/\.[0-9a-f]{6,}|curl[^|]*\|[[:space:]]*(ba)?sh|wget[^|]*\|[[:space:]]*(ba)?sh' /home/*/.bashrc /home/*/.profile /root/.bashrc /root/.profile; then
    flag "a shell start-up file downloads or runs a hidden program"; fi
  if ps -eo user=,comm= | awk '$2 ~ /^(redis-server|kworkerds|xmrig|kdevtmpfsi|kinsing)$/ && $1 != "redis"' | grep -q .; then
    flag "miner-like process running"; fi
  if [ -d "$APP_DIR" ] && [ ! -f "$APP_DIR/ops/server/bootstrap.sh" ]; then flag "$APP_DIR holds an OLD application"; fi
  id psfuser >/dev/null 2>&1 && flag "user psfuser exists: this looks like the old server"
  [ "$bad" = 1 ] && { [ -n "${ALLOW_DIRTY:-}" ] && { warn "ALLOW_DIRTY set: continuing"; return 0; }; die "not a clean install: stop and ask"; }
  echo "  ${G}clean${N}: no hidden programs, no miner-like processes, no old application"
  passwd -S root 2>/dev/null | awk '{exit !($2=="L")}' || warn "  root still has a password: run  sudo bash ~/psf-kit/base/start.sh finish"
  . /etc/os-release; echo "  $PRETTY_NAME, $(nproc) CPU, $(free -h | awk '/Mem:/{print $2}') RAM, $(df -h / | awk 'NR==2{print $4}') free on /"
}

step_harden(){
  local h; for h in "$HERE/harden.sh" "$APP_DIR/ops/server/harden.sh"; do [ -f "$h" ] && { bash "$h"; return; }; done
  die "harden.sh not found next to bootstrap.sh"
}

step_system(){
  say "1/9 system: packages, Python $PY_VERSION (uv), Node 22, folders"
  export DEBIAN_FRONTEND=noninteractive
  printf 'DPkg::Lock::Timeout "600";\n' > /etc/apt/apt.conf.d/90psf-lock-wait   # wait (up to 10 min) for the automatic updates instead of failing
  apt-get update -q
  apt-get -y -q full-upgrade
  apt-get install -y -q git nginx postgresql postgresql-contrib build-essential pkg-config curl ca-certificates certbot \
    ufw jq libpq-dev libmagic1 acl rsync unzip openssl ghostscript ffmpeg \
    libreoffice-writer-nogui libreoffice-calc-nogui libreoffice-impress-nogui   # "Convert to PDF" for staff
  # Python: the same 3.12 as the laptop and the tests, from uv (no change to Ubuntu's own Python)
  if ! command -v uv >/dev/null; then
    curl -LsSf https://astral.sh/uv/install.sh | env UV_INSTALL_DIR=/usr/local/bin UV_NO_MODIFY_PATH=1 sh
  fi
  install -d -m 755 "$UV_PY_DIR"
  UV_PYTHON_INSTALL_DIR="$UV_PY_DIR" uv python install "$PY_VERSION" >/dev/null
  chmod -R a+rX "$UV_PY_DIR"
  # Node 22 LTS from NodeSource (the Next.js builds are tested on 22)
  if ! command -v node >/dev/null || [ "$(node -v | sed 's/v\([0-9]*\).*/\1/')" -lt 22 ]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y -q nodejs
  fi
  id "$APP_USER" >/dev/null 2>&1 || useradd --system --home-dir "$APP_HOME" --create-home --shell /usr/sbin/nologin "$APP_USER"
  install -d -m 750 -o "$APP_USER" -g "$APP_USER" "$APP_HOME"
  getent group psf-backup >/dev/null && usermod -aG psf-backup "$APP_USER"   # dashboard: list/download backups
  install -d -m 755 -o "$APP_USER" -g "$APP_USER" /opt/apps /var/lib/psf /var/lib/psf/maint
  install -d -m 755 /var/www/letsencrypt /var/www/psf-landing
  install -d -m 750 -o root -g psf-backup /srv/psf/backups/server 2>/dev/null || install -d -m 750 /srv/psf/backups/server
  setfacl -m "u:$APP_USER:rwx" -m "d:u:$APP_USER:rwx" /srv/psf/backups/server 2>/dev/null || true
  ufw deny 11434/tcp >/dev/null 2>&1 || true
  systemctl enable --now postgresql nginx >/dev/null
  echo "node $(node -v) · python $(UV_PYTHON_INSTALL_DIR=$UV_PY_DIR uv python find $PY_VERSION) · PostgreSQL $(psql -V | awk '{print $3}') · nginx $(nginx -v 2>&1 | cut -d/ -f2)"
}

step_db(){
  say "2/9 databases: two roles (not superusers) with new passwords, two databases"
  touch "$SECRETS"; chmod 600 "$SECRETS"
  # shellcheck disable=SC1090
  . "$SECRETS"
  local role db var pw pair
  for pair in accounts_app:psf_accounts:ACCOUNTS_DB_PASSWORD apex_app:psf_apex:APEX_DB_PASSWORD; do
    IFS=: read -r role db var <<<"$pair"
    pw=${!var:-}
    if [ -z "$pw" ]; then pw=$(openssl rand -base64 30 | tr -d '/+=' | cut -c1-32); echo "$var=$pw" >> "$SECRETS"; fi
    if runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$role'" | grep -q 1; then
      runuser -u postgres -- psql -q -c "ALTER ROLE $role LOGIN NOSUPERUSER NOCREATEROLE PASSWORD '$pw'"
    else
      runuser -u postgres -- psql -q -c "CREATE ROLE $role LOGIN NOSUPERUSER NOCREATEROLE PASSWORD '$pw'"
    fi
    runuser -u postgres -- psql -tAc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1 \
      || runuser -u postgres -- psql -q -c "CREATE DATABASE $db OWNER $role"
    runuser -u postgres -- psql -q -d "$db" -c "CREATE EXTENSION IF NOT EXISTS citext" -c "CREATE EXTENSION IF NOT EXISTS pgcrypto"
    echo "$db (owner $role): ready"
  done
  grep -qE "^listen_addresses" /etc/postgresql/*/main/postgresql.conf || true
  echo "PostgreSQL listens on 127.0.0.1 only (Ubuntu default); passwords in $SECRETS (root only)"
}

step_tune(){
  say "tune: PostgreSQL, nginx, kernel and workers sized to this server ($(nproc) CPU, $(free -g | awk '/Mem:/{print $2+1}') GB)"
  local mem_mb cpus pgv conf sb ecs ngx tmp d
  mem_mb=$(free -m | awk '/Mem:/{print $2}'); cpus=$(nproc)
  sb=$(( mem_mb / 5 )); [ "$sb" -gt 4096 ] && sb=4096           # shared_buffers ≈ 20 % of RAM, at most 4 GB
  ecs=$(( mem_mb * 55 / 100 ))                                    # effective_cache_size ≈ 55 % of RAM
  pgv=$(ls /etc/postgresql 2>/dev/null | sort -V | tail -1)
  if [ -n "$pgv" ]; then
    conf=/etc/postgresql/$pgv/main/conf.d; install -d "$conf"
    cat > "$conf/90-psf.conf" <<EOF
# psf-base (bootstrap.sh tune): sized for ${mem_mb} MB RAM, ${cpus} CPU, SSD. Local connections only (Ubuntu default).
listen_addresses = 'localhost'
max_connections = 100
shared_buffers = ${sb}MB
effective_cache_size = ${ecs}MB
work_mem = 16MB
maintenance_work_mem = 512MB
random_page_cost = 1.1
effective_io_concurrency = 200
wal_compression = on
checkpoint_completion_target = 0.9
max_wal_size = 2GB
max_worker_processes = ${cpus}
max_parallel_workers = ${cpus}
max_parallel_workers_per_gather = 2
log_min_duration_statement = 1000
EOF
    systemctl restart "postgresql" && echo "  PostgreSQL $pgv: shared_buffers ${sb} MB, cache ${ecs} MB, slow queries (>1 s) logged"
  fi
  # nginx: compression + open-file cache, only the directives the system nginx.conf does not already set
  ngx=$(nginx -T 2>/dev/null | grep -vE '^\s*#' || true); tmp=$(mktemp)
  echo "# psf-base (bootstrap.sh tune): compression and file cache" > "$tmp"
  for d in "gzip_vary on" "gzip_proxied any" "gzip_comp_level 5" "gzip_min_length 1024" \
           "gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml" \
           "open_file_cache max=10000 inactive=60s" "open_file_cache_valid 120s" "open_file_cache_errors on" "server_tokens off"; do
    echo "$ngx" | grep -qE "^\s*${d%% *}\s" || echo "$d;" >> "$tmp"
  done
  install -m 644 "$tmp" /etc/nginx/conf.d/psf-perf.conf; rm -f "$tmp"
  if nginx -t >/dev/null 2>&1; then systemctl reload nginx 2>/dev/null || true; echo "  nginx: $(grep -c ';' /etc/nginx/conf.d/psf-perf.conf) settings added"; else rm -f /etc/nginx/conf.d/psf-perf.conf; warn "  nginx tuning skipped (nginx -t refused it)"; fi
  cat > /etc/sysctl.d/91-psf-perf.conf <<'EOF'
# psf-base (bootstrap.sh tune): more simultaneous connections, faster reuse
net.core.somaxconn = 4096
net.ipv4.tcp_max_syn_backlog = 4096
net.ipv4.ip_local_port_range = 10240 65000
net.ipv4.tcp_fin_timeout = 15
net.core.netdev_max_backlog = 4096
vm.swappiness = 10
fs.inotify.max_user_watches = 524288
EOF
  sysctl -q --system >/dev/null 2>&1 || true
  # API workers: one per CPU, at most 4 (each ~150 MB)
  if [ -f /etc/systemd/system/psf-api.service ]; then
    local w=$(( cpus > 4 ? 4 : cpus )); [ "$w" -lt 2 ] && w=2
    sed -i "s/^Environment=API_WORKERS=[0-9]* /Environment=API_WORKERS=$w /" /etc/systemd/system/psf-api.service
    systemctl daemon-reload; systemctl restart psf-api 2>/dev/null || true; echo "  API: $w workers"
  fi
  # services a VMware server never uses (no modem, no USB disks, no battery, no firmware updates inside a VM)
  local s off=()
  for s in ModemManager.service udisks2.service upower.service fwupd.service; do
    systemctl list-unit-files "$s" >/dev/null 2>&1 && systemctl is-enabled -q "$s" 2>/dev/null && { systemctl disable --now "$s" >/dev/null 2>&1 && off+=("${s%.service}"); }
  done
  [ "${#off[@]}" -gt 0 ] && echo "  switched off (unused in a VM): ${off[*]}"
  return 0
}

step_key(){
  say "3/9 GitHub deploy key (read-only) for $APP_USER"
  install -d -m 700 -o "$APP_USER" -g "$APP_USER" "$APP_HOME/.ssh"
  [ -f "$APP_HOME/.ssh/github_deploy" ] || as_app "ssh-keygen -q -t ed25519 -f $APP_HOME/.ssh/github_deploy -N '' -C 'psf-base deploy (read-only)'"
  grep -q "github_deploy" "$APP_HOME/.ssh/config" 2>/dev/null \
    || printf 'Host github.com\n  IdentityFile ~/.ssh/github_deploy\n  IdentitiesOnly yes\n' > "$APP_HOME/.ssh/config"
  grep -q '^github.com ' "$APP_HOME/.ssh/known_hosts" 2>/dev/null || ssh-keyscan -t ed25519 github.com 2>/dev/null >> "$APP_HOME/.ssh/known_hosts"
  chown -R "$APP_USER:$APP_USER" "$APP_HOME/.ssh"; chmod 600 "$APP_HOME/.ssh/config"
  until as_app "ssh -o BatchMode=yes -T git@github.com 2>&1 || true" | grep -q "successfully authenticated"; do  # ssh -T exits 1 even when accepted
    echo
    echo "Add this key on GitHub: psf-org/psf-website → Settings → Deploy keys → Add deploy key"
    echo "Title: psf-base · leave \"Allow write access\" UNticked · paste this line:"
    echo; cat "$APP_HOME/.ssh/github_deploy.pub"; echo
    read -r -p "Press Enter when it is added (Ctrl+C to stop) " _
  done
  echo "GitHub accepts the deploy key (read-only)"
}

step_code(){
  say "4/9 code: $REF into $APP_DIR, Python venv ($PY_VERSION), front-end packages"
  if [ -d "$APP_DIR/.git" ]; then as_app "git fetch -q --prune origin && git checkout -q $REF && git reset -q --hard origin/$REF"
  else install -d -o "$APP_USER" -g "$APP_USER" "$APP_DIR"; (cd /opt/apps && runuser -u "$APP_USER" -- env HOME="$APP_HOME" git clone -q --branch "$REF" "$REPO" "$APP_DIR"); fi
  as_app "git log -1 --format='commit %h %s (%cr)'"
  as_app "[ -x api/.venv/bin/python ] || uv venv -q --seed -p $PY_VERSION api/.venv; api/.venv/bin/python -m pip install -q --upgrade pip; api/.venv/bin/pip install -q -r api/requirements.txt"
  as_app "(cd web && $PNPM install --frozen-lockfile --silent) && (cd web-apex && $PNPM install --frozen-lockfile --silent)"
  install -d -o "$APP_USER" -g "$APP_USER" "$APP_DIR/api/uploads"
  ln -sfn "$APP_DIR" /srv/psf/site 2>/dev/null || true
  echo "Python $(as_app 'api/.venv/bin/python -V') and Node packages installed"
}

step_env(){
  say "5/9 settings: api/.env, web/.env.local, web-apex/.env.local (new secrets)"
  [ -d "$APP_DIR/.git" ] || die "run step code first"
  [ -s "$SECRETS" ] || die "run step db first"
  # shellcheck disable=SC1090
  . "$SECRETS"
  local f
  for f in api/.env:api/.env.example web/.env.local:web/.env.local.example web-apex/.env.local:web-apex/.env.local.example; do
    as_app "[ -f ${f%%:*} ] || cp ${f##*:} ${f%%:*}; chmod 600 ${f%%:*}"
  done
  local sms_user="" sms_pw=""
  if ! grep -qE '^INTOUCH_SMS_PASSWORD=.+' "$APP_DIR/api/.env"; then
    echo "InTouch SMS (the NEW password, after you changed it). Press Enter twice to leave SMS off for now."
    read -r -p "  InTouch username: " sms_user || true
    read -r -s -p "  InTouch password: " sms_pw || true; echo
  fi
  # values travel in the environment (never on a command line), then psfapp writes its own files
  export ACC_PW="$ACCOUNTS_DB_PASSWORD" APX_PW="$APEX_DB_PASSWORD" SMS_USER="$sms_user" SMS_PW="$sms_pw"
  export PSF_SITE="https://$(cat /etc/psf/canonical-host 2>/dev/null || echo psf.org.rw)"   # GUIDE-031: sudo psf www on|off
  (cd "$APP_DIR" && runuser -u "$APP_USER" -- python3 - "$APP_DIR" <<'PY'
import os, re, secrets, sys
root = sys.argv[1]
def edit(path, values, only_if_empty=()):
    p = os.path.join(root, path)
    lines = open(p, encoding="utf-8").read().splitlines()
    seen = set()
    for i, line in enumerate(lines):
        m = re.match(r"^([A-Z0-9_]+)=(.*)$", line)
        if not m or m.group(1) not in values:
            continue
        k, cur = m.group(1), m.group(2).strip()
        seen.add(k)
        if k in only_if_empty and cur and "CHANGE_ME" not in cur:
            continue
        lines[i] = f"{k}={values[k]}"
    lines += [f"{k}={v}" for k, v in values.items() if k not in seen]
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    os.chmod(tmp, 0o600)
    os.replace(tmp, p)
def current(path, key):
    for line in open(os.path.join(root, path), encoding="utf-8"):
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip()
    return ""
tok = lambda n: secrets.token_urlsafe(n)  # noqa: E731
reval = current("api/.env", "REVALIDATE_SECRET") or tok(32)
api = {
    "APP_ENV": "production", "DEBUG": "false",
    "DATABASE_URL": f"postgresql+asyncpg://accounts_app:{os.environ['ACC_PW']}@127.0.0.1:5432/psf_accounts",
    "APEX_DATABASE_URL": f"postgresql+asyncpg://apex_app:{os.environ['APX_PW']}@127.0.0.1:5432/psf_apex",
    "SECRET_KEY": tok(48), "SIGNING_PEPPER": tok(48), "REVALIDATE_SECRET": reval,
    "CORS_ORIGINS": "https://psf.org.rw,https://www.psf.org.rw,https://accounts.psf.org.rw",
    "TRUSTED_PROXIES": "127.0.0.1,::1",
    "PUBLIC_SITE_URL": os.environ.get("PSF_SITE", "https://psf.org.rw"), "ACCOUNTS_SITE_URL": "https://accounts.psf.org.rw",
    "PUBLIC_REVALIDATE_URL": "http://127.0.0.1:3001/api/revalidate",
    "UPLOAD_ROOT": "./uploads", "BACKUP_DIR": "/srv/psf/backups/server",
}
keep = {"SECRET_KEY", "SIGNING_PEPPER"}   # generated once, never replaced (SIGNING_PEPPER must never change)
if os.environ.get("SMS_PW"):
    api.update(SMS_PROVIDER="intouch", INTOUCH_SMS_USERNAME=os.environ["SMS_USER"], INTOUCH_SMS_PASSWORD=os.environ["SMS_PW"])
elif not current("api/.env", "INTOUCH_SMS_PASSWORD"):
    api["SMS_PROVIDER"] = "log"
if not current("api/.env", "EMAIL_PROVIDER") or "CHANGE_ME" in current("api/.env", "SMTP_PASSWORD"):
    api["EMAIL_PROVIDER"] = "log"     # until IT sends the no-reply mailbox details (sudo psf env)
edit("api/.env", api, only_if_empty=keep)
edit("web-apex/.env.local", {"REVALIDATE_SECRET": reval, "NEXT_PUBLIC_SITE_URL": os.environ.get("PSF_SITE", "https://psf.org.rw"),
                             "API_INTERNAL_URL": "http://127.0.0.1:8000"})
edit("web/.env.local", {"API_INTERNAL_URL": "http://127.0.0.1:8000", "NEXT_PUBLIC_PUBLIC_SITE_URL": os.environ.get("PSF_SITE", "https://psf.org.rw")})
left = [l.split("=")[0] for l in open(os.path.join(root, "api/.env")) if "CHANGE_ME" in l]
print("api/.env ready" + (f" (still CHANGE_ME: {', '.join(left)})" if left else ""))
PY
  )
  unset ACC_PW APX_PW SMS_USER SMS_PW PSF_SITE
  if [ -f "$BOOT/data-imported" ]; then
    as_app "api/.venv/bin/python tools/migrate.py up"
  else   # new server: the databases come from your laptop archive in step data (which migrates after restoring)
    echo "databases: filled from your laptop archive in the data step (migrations run there)"
  fi
  as_app "cd api && .venv/bin/python -c 'import app.main' && echo 'API imports OK'"
  grep -q '^SMS_PROVIDER=intouch' "$APP_DIR/api/.env" && echo "SMS: InTouch (real messages)" || warn "SMS: log only. Add the account later: sudo psf env"
  warn "Copy SIGNING_PEPPER from $APP_DIR/api/.env into the PSF password file now (sudo psf env shows it): it must never change."
}

step_data(){
  local f=${1:-}
  say "6/9 data: your laptop's databases and uploads"
  [ -f "$f" ] || die "give the archive: sudo bash $0 data ~/psf-data-<date>.tgz   (laptop: bash tools/db_move.sh export)"
  local tmp=$APP_HOME/psf-data-import.tgz
  install -m 600 -o "$APP_USER" -g "$APP_USER" "$f" "$tmp"
  systemctl stop "${UNITS[@]}" 2>/dev/null || true
  # First import on a new server: start from two EMPTY databases, so nothing a half-finished earlier run created can
  # clash with the restore. Only when nothing was imported before AND there are no accounts (never touches real data).
  local n_acc=0 pair role db
  [ "$(pg_q psf_accounts "SELECT to_regclass('public.accounts') IS NOT NULL")" = t ] && n_acc=$(pg_q psf_accounts "SELECT count(*) FROM accounts")
  if [ ! -f "$BOOT/data-imported" ] && [ "$n_acc" = 0 ]; then
    for pair in accounts_app:psf_accounts apex_app:psf_apex; do
      IFS=: read -r role db <<<"$pair"
      runuser -u postgres -- psql -q -c "DROP DATABASE IF EXISTS $db WITH (FORCE)" -c "CREATE DATABASE $db OWNER $role"
      runuser -u postgres -- psql -q -d "$db" -c "CREATE EXTENSION IF NOT EXISTS citext" -c "CREATE EXTENSION IF NOT EXISTS pgcrypto"
    done
    echo "  first import: psf_accounts and psf_apex reset to empty (they held no data)"
  fi
  as_app "PSF_APPS_STOPPED=1 bash tools/db_move.sh import $tmp"
  date '+%F %T' > "$BOOT/data-imported"
  shred -u "$tmp"
  as_app "api/.venv/bin/python tools/prod_check.py --fix" || warn "some laptop addresses remain in the content (listed above): correct them in the dashboard"
  systemctl start "${UNITS[@]}" 2>/dev/null || true
  echo "Imported. Delete the uploaded copy:  shred -u $f"
}

step_start(){
  say "7/9 start: build both sites, systemd services (start at boot, restart on failure)"
  as_app "(cd web && $PNPM build >/tmp/psf-build-web.log 2>&1 || { tail -30 /tmp/psf-build-web.log; exit 1; }) && echo 'dashboard built'"
  as_app "(cd web-apex && $PNPM build >/tmp/psf-build-apex.log 2>&1 || { tail -30 /tmp/psf-build-apex.log; exit 1; }) && echo 'public site built'"
  local u; for u in "${UNITS[@]}"; do install -m 644 "$APP_DIR/ops/systemd/$u.service" /etc/systemd/system/; done
  systemctl daemon-reload
  systemctl enable "${UNITS[@]}" >/dev/null 2>&1
  systemctl restart psf-api; sleep 4
  curl -sf 127.0.0.1:8000/api/v1/health >/dev/null && echo "API answers" || { journalctl -u psf-api -n 30 --no-pager; die "API did not start"; }
  systemctl restart psf-accounts psf-web; sleep 5
  for u in "${UNITS[@]}"; do systemctl is-active -q "$u" && echo "  $u running" || { journalctl -u "$u" -n 20 --no-pager; die "$u did not start"; }; done
}

step_web(){
  say "8/9 web: nginx, maintenance page, placeholders (temporary certificates until 'certs')"
  local d
  for d in "${DOMAINS[@]}"; do
    if [ ! -e "/etc/ssl/managed/live/$d/fullchain.pem" ]; then
      install -d "/etc/ssl/managed/live/$d"
      openssl req -x509 -nodes -newkey rsa:2048 -days 14 -subj "/CN=$d" -addext "subjectAltName=DNS:$d" \
        -keyout "/etc/ssl/managed/live/$d/privkey.pem" -out "/etc/ssl/managed/live/$d/fullchain.pem" 2>/dev/null
      chmod 600 "/etc/ssl/managed/live/$d/privkey.pem"; echo "  temporary certificate for $d (14 days, until 'certs')"
    fi
  done
  as_app "python3 ops/landing/build.py >/dev/null && echo 'maintenance page built'"
  (cd "$APP_DIR" && OPS_USER="$APP_USER" bash ops/landing/install.sh install >/dev/null && echo "maintenance page service installed")
  (cd "$APP_DIR" && APP_USER="$APP_USER" bash ops/nginx/install.sh)
  for d in psf.org.rw accounts.psf.org.rw booking.psf.org.rw; do
    printf '  https://%-22s → %s\n' "$d" "$(curl -sk -o /dev/null -w '%{http_code}' --resolve "$d:443:127.0.0.1" "https://$d/")"
  done
}

step_cli(){
  say "9/9 the psf command, settings folder, login message"
  install -m 755 "$APP_DIR/ops/base/psf" /usr/local/sbin/psf
  install -m 755 "$APP_DIR/ops/security/psf_watch.py" /usr/local/sbin/psf-watch
  install -m 755 "$APP_DIR/ops/security/psf_track.sh" /usr/local/sbin/psf-track       # GUIDE-031: changes + undo
  install -m 644 "$APP_DIR/ops/nginx/snippets/psf-apex-app.conf" /etc/nginx/snippets/psf-apex-app.conf 2>/dev/null || true
  getent group psf-helpers >/dev/null || groupadd psf-helpers
  command -v sudoreplay >/dev/null || true
  [ -d /var/lib/psf/track/.git ] || /usr/local/sbin/psf-track snapshot --quiet "starting point" || true
  install -d -m 750 /etc/psf /etc/psf/grants /var/log/psf
  [ -f /etc/psf/ssl-mode ] || echo free > /etc/psf/ssl-mode
  echo "  sudo psf help    (psfadmin: everything · uploader: limited, more with: sudo psf grant uploader <hours> ops)"
}

step_certs(){
  say "certificates: free Let's Encrypt for the 6 names (renews by itself)"
  local pub d ip
  pub=$(curl -s -m 8 https://api.ipify.org || true)
  for d in "${DOMAINS[@]}"; do
    ip=$(getent ahostsv4 "$d" | awk 'NR==1{print $1}')
    printf '  %-22s DNS %-16s (this server goes out as %s)\n' "$d" "${ip:-none}" "${pub:-?}"
  done
  CERT_EMAIL="$EMAIL" bash "$APP_DIR/ops/ssl/free-ssl.sh" fix
  systemctl enable --now certbot.timer >/dev/null 2>&1 || true
  echo "certbot.timer renews it. Paid AOS certificate after go-live: sudo psf golive, then sudo psf ssl"
}

step_timers(){
  say "timers: backups (nightly 02:30, full on Sundays 03:00), auto-deploy every 3 min, AI memory, security watch, certificate guard"
  [ -d "$APP_DIR/ops/systemd" ] || die "no $APP_DIR/ops/systemd: run step code first"
  local t
  for t in psf-backup psf-backup-weekly psf-autodeploy psf-ai-refresh psf-watch psf-watch-daily psf-ssl-guard; do
    install -m 644 "$APP_DIR/ops/systemd/$t.service" "$APP_DIR/ops/systemd/$t.timer" /etc/systemd/system/
  done
  [ -f /etc/psf-backup.env ] || install -m 600 "$APP_DIR/ops/backup/psf-backup.env.example" /etc/psf-backup.env
  step_cli >/dev/null
  if [ ! -f /etc/psf-watch.env ]; then
    install -m 600 /dev/null /etc/psf-watch.env
    { echo "# psf-watch alerts (root only). Phones comma-separated, e.g. 0788xxxxxx,0784xxxxxx"
      echo "# The InTouch username/password are NOT copied here: psf-watch uses the ones in api/.env (GUIDE-029)."
      echo "ALERT_PHONES="; } >> /etc/psf-watch.env
  fi
  systemctl daemon-reload
  systemctl enable --now psf-backup.timer psf-backup-weekly.timer psf-autodeploy.timer psf-ai-refresh.timer psf-watch.timer psf-watch-daily.timer psf-ssl-guard.timer >/dev/null
  /usr/local/sbin/psf-watch baseline >/dev/null && echo "psf-watch: baseline taken. Set ALERT_PHONES: sudo nano /etc/psf-watch.env, then: sudo psf watch test-alert"
  systemctl list-timers 'psf-*' --no-pager
}

step_ai(){
  say "ai: private PSF assistant model (Ollama + ${AI_MODEL:-qwen2.5:1.5b}), reachable only from this server"
  [ -f "$APP_DIR/api/.env" ] || die "run step env first"
  local model=${AI_MODEL:-qwen2.5:1.5b} od=/etc/systemd/system/ollama.service.d
  command -v ollama >/dev/null || curl -fsSL https://ollama.com/install.sh | sh
  install -d "$od"
  rm -f "$od/20-offline.conf"; systemctl daemon-reload; systemctl restart ollama
  for _ in $(seq 1 20); do curl -sf 127.0.0.1:11434/api/version >/dev/null && break; sleep 1; done
  ollama pull "$model"
  printf '[Service]\nEnvironment=OLLAMA_HOST=127.0.0.1:11434\nEnvironment=OLLAMA_NUM_PARALLEL=1\nEnvironment=OLLAMA_MAX_LOADED_MODELS=1\nEnvironment=OLLAMA_KEEP_ALIVE=30m\nNice=10\nCPUWeight=20\nMemoryMax=3G\n' > "$od/10-psf.conf"
  printf '[Service]\n# no internet for the model; "bootstrap.sh ai" lifts this only while downloading\nIPAddressDeny=any\nIPAddressAllow=localhost\n' > "$od/20-offline.conf"
  systemctl daemon-reload; systemctl restart ollama
  for _ in $(seq 1 20); do curl -sf 127.0.0.1:11434/api/version >/dev/null && break; sleep 1; done
  ss -Htln | grep -q '127.0.0.1:11434' || die "Ollama is not listening on 127.0.0.1:11434"
  as_app "grep -q '^AI_PROVIDER=' api/.env && sed -i 's/^AI_PROVIDER=.*/AI_PROVIDER=ollama/' api/.env || echo 'AI_PROVIDER=ollama' >> api/.env
          grep -q '^AI_MODEL=' api/.env && sed -i 's/^AI_MODEL=.*/AI_MODEL=$model/' api/.env || echo 'AI_MODEL=$model' >> api/.env"
  systemctl restart psf-api
  echo "model $model ready: local only, no internet. Off: sudo psf ai off"
}

step_check(){
  say "check"
  row(){ printf '  %-34s %s\n' "$1" "$2"; }
  yes(){ printf '%sdone%s' "$G" "$N"; }; no(){ printf '%smissing%s  → %s' "$R" "$N" "$1"; }
  id "$APP_USER" >/dev/null 2>&1 && [ "$(getent passwd "$APP_USER" | cut -d: -f7)" = /usr/sbin/nologin ] && row "service user $APP_USER (no login)" "$(yes)" || row "service user $APP_USER" "$(no 'step system')"
  id uploader >/dev/null 2>&1 && row "uploader (limited)" "$(yes)" || row "uploader" "$(no 'step harden')"
  command -v node >/dev/null && command -v uv >/dev/null && row "node + uv python" "$(yes)" || row "node + uv python" "$(no 'step system')"
  runuser -u postgres -- psql -tAc "SELECT count(*) FROM pg_database WHERE datname IN ('psf_accounts','psf_apex')" 2>/dev/null | grep -q 2 \
    && row "databases" "$(yes)" || row "databases" "$(no 'step db')"
  [ -d "$APP_DIR/.git" ] && row "code ($(as_app 'git log -1 --format=%h' 2>/dev/null))" "$(yes)" || row "code" "$(no 'step key, step code')"
  [ -f "$APP_DIR/api/.env" ] && ! grep -q CHANGE_ME "$APP_DIR/api/.env" && grep -qE '^SECRET_KEY=.{32,}' "$APP_DIR/api/.env" \
    && row "api/.env" "$(yes)" || row "api/.env" "$(no 'step env')"
  local u up=0; for u in "${UNITS[@]}"; do systemctl is-active -q "$u" 2>/dev/null && up=$((up+1)); done
  [ "$up" = 3 ] && row "apps running (3 services)" "$(yes)" || row "apps running" "$(no "step start ($up of 3)")"
  [ -L /etc/nginx/sites-enabled/05-psf-apex.conf ] && row "nginx sites" "$(yes)" || row "nginx sites" "$(no 'step web')"
  [ -x /usr/local/sbin/psf ] && row "psf command" "$(yes)" || row "psf command" "$(no 'step cli')"
  local iss; iss=$(openssl x509 -noout -issuer -in /etc/ssl/managed/live/psf.org.rw/fullchain.pem 2>/dev/null | sed -E 's/.*CN ?= ?//')
  case "$iss" in ""|psf.org.rw) row "real certificate" "$(no 'step certs')" ;; *) row "real certificate" "$(yes) ($iss, $(cat /etc/psf/ssl-mode 2>/dev/null))" ;; esac
  systemctl is-active -q psf-autodeploy.timer 2>/dev/null && row "timers (deploy, backup, watch, ssl)" "$(yes)" || row "timers" "$(no 'step timers')"
  as_app "api/.venv/bin/python tools/prod_check.py" >/dev/null 2>&1 && row "no localhost in settings/content" "$(yes)" || row "no localhost in settings/content" "$(no 'sudo psf app api/.venv/bin/python tools/prod_check.py --fix')"
  local h; h=$(curl -sk -m 8 --resolve psf.org.rw:443:127.0.0.1 https://psf.org.rw/api/v1/health/db || true)
  echo "$h" | grep -q '"ok"' && row "API + database via nginx" "$(yes)" || row "API + database via nginx" "$(no 'sudo psf logs api')"
}

cmd=${1:-check}; shift || true
case "$cmd" in
  preflight) step_preflight ;; harden) step_harden ;; system) step_system ;; db) step_db ;; key) step_key ;;
  code) step_code ;; env) step_env ;; data) step_data "${1:-}" ;; start) step_start ;; web) step_web ;; cli) step_cli ;; tune) step_tune ;;
  certs) step_certs ;; timers) step_timers ;; ai) step_ai ;; check) step_check ;;
  all) step_preflight; step_harden; step_system; step_db; step_key; step_code; step_env
       if [ $# -gt 1 ]; then warn "several archives given: using the newest, $(printf '%s\n' "$@" | sort | tail -1)"; set -- "$(printf '%s\n' "$@" | sort | tail -1)"; fi
       if [ -n "${1:-}" ]; then step_data "$1"; else warn "no data archive given: the site starts empty (later: sudo psf data <archive>)"; fi
       step_start; step_web; step_cli; step_tune; step_check
       echo; echo "Next: sudo bash $APP_DIR/ops/server/bootstrap.sh certs   then   ... timers" ;;
  *) sed -n 2,19p "$0"; exit 1 ;;
esac
