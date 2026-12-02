#!/usr/bin/env bash
# One script for a clean Ubuntu 24.04 server (the reinstalled psf-prod). It does Step 8 §6 for you, in order,
# and can be run again at any time: every step checks what is already done and skips it.
#
#   [LAPTOP]    scp ops/server/bootstrap.sh ops/server/harden.sh psf-base:~/
#   [VM-admin]  sudo bash ~/bootstrap.sh all ~/psf-data-<date>.tgz   # preflight → harden → system → db → key → code → env
#                                                                     #   → data → start → web
#               sudo bash ~/bootstrap.sh data ~/psf-data-<date>.tgz   # (data again later, any time after "env")
#               sudo bash ~/bootstrap.sh certs             # real certificates, once DNS points at this server
#               sudo bash ~/bootstrap.sh timers            # backups + auto-deploy of main every 3 minutes
#               sudo bash ~/bootstrap.sh ai                # optional: private PSF AI (Ollama, this server only, no internet)
#               sudo bash ~/bootstrap.sh check             # what is done / missing, in one table
#               sudo bash ~/bootstrap.sh preflight         # is this a CLEAN server? (also run first by "all" and "data")
#   One step only: sudo bash ~/bootstrap.sh <preflight|harden|system|db|key|code|env|data|start|web|certs|timers|ai|check>
#
# After "code", the script also exists in the repository: sudo bash /opt/apps/psf-site/ops/server/bootstrap.sh check
# Secrets: database passwords are generated here and kept in /root/psf-bootstrap/secrets.env (root only);
# api/.env gets new SECRET_KEY / SIGNING_PEPPER / REVALIDATE_SECRET. Nothing is copied from the old server.
set -Eeuo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
APP_USER=psfuser
APP_DIR=${APP_DIR:-/opt/apps/psf-site}
REPO=${REPO:-git@github.com:psf-org/psf-website.git}
REF=${REF:-main}
EMAIL=${CERT_EMAIL:-gadi@psf.org.rw}
DOMAINS=(psf.org.rw www.psf.org.rw accounts.psf.org.rw booking.psf.org.rw ai.psf.org.rw members.psf.org.rw)
BOOT=/root/psf-bootstrap; SECRETS=$BOOT/secrets.env
PNPM="npx -y pnpm@9.15.4"
G=$'\033[1;32m'; R=$'\033[1;31m'; Y=$'\033[1;33m'; N=$'\033[0m'
say(){ printf '\n%s== %s%s\n' "$G" "$*" "$N"; }
warn(){ printf '%s%s%s\n' "$Y" "$*" "$N"; }
die(){ printf '%sERROR: %s%s\n' "$R" "$*" "$N" >&2; exit 1; }
as_app(){ sudo -u "$APP_USER" -H bash -lc "cd '$APP_DIR' 2>/dev/null || cd ~; $*"; }
# never stop silently again (GUIDE-023: "all" ended after the packages without a word)
trap 'printf "%sSTOPPED at line %s: %s (exit %s). Fix it and run the same command again: finished steps are skipped.%s\n" "$R" "$LINENO" "$BASH_COMMAND" "$?" "$N" >&2' ERR
install -d -m 700 "$BOOT"

ssh_ports(){ # every port sshd really listens on (classic service or Ubuntu 24.04 socket activation)
  {
    ss -Htlnp 2>/dev/null | awk '/\("sshd"|\("systemd",pid=1,/ {n=split($4,a,":"); print a[n]}' || true
    systemctl show ssh.socket -p Listen 2>/dev/null | grep -oE '[0-9]+ \(Stream\)' | cut -d' ' -f1 || true
    sshd -T 2>/dev/null | awk '/^port /{print $2}' || true
    cat /etc/ssh/sshd_config /etc/ssh/sshd_config.d/*.conf 2>/dev/null | awk '/^[[:space:]]*Port[[:space:]]+[0-9]+/{print $2}' || true
  } | { grep -E '^[0-9]+$' || true; } | sort -un
}

step_preflight(){
  say "preflight: is this a clean server?"
  local bad=0 f
  flag(){ printf '  %sNOT CLEAN%s  %s\n' "$R" "$N" "$*"; bad=1; }
  for f in /home/*/.cache/.*/run /root/.cache/.*/run /tmp/.*/run /var/tmp/.*/run; do [ -e "$f" ] && flag "hidden program $f"; done
  grep -lsE '\.cache/\.[0-9a-f]{6,}|curl[^|]*\|[[:space:]]*(ba)?sh|wget[^|]*\|[[:space:]]*(ba)?sh' /home/*/.bashrc /home/*/.profile /home/*/.bash_profile /root/.bashrc /root/.profile 2>/dev/null \
    | while read -r f; do printf '  %sNOT CLEAN%s  a shell start-up file runs a hidden program: %s\n' "$R" "$N" "$f"; done
  grep -qsE '\.cache/\.[0-9a-f]{6,}' /home/*/.bashrc /home/*/.profile /home/*/.bash_profile /root/.bashrc /root/.profile && bad=1
  ps -eo user=,comm= 2>/dev/null | awk '$2 ~ /^(redis-server|kworkerds|xmrig|kdevtmpfsi|kinsing)$/ && $1 != "redis" {print}' | sort -u \
    | while read -r u c; do printf '  %sNOT CLEAN%s  process %s running as %s\n' "$R" "$N" "$c" "$u"; done
  ps -eo user=,comm= 2>/dev/null | awk '$2 ~ /^(redis-server|kworkerds|xmrig|kdevtmpfsi|kinsing)$/ && $1 != "redis"' | grep -q . && bad=1
  if [ -d "$APP_DIR" ] && [ ! -f "$APP_DIR/ops/server/bootstrap.sh" ]; then
    flag "$APP_DIR holds the OLD application (no ops/ folder): this is the old server, not a fresh one"
  fi
  for f in "$APP_DIR"/*.sql "$APP_DIR"/*.dump "$APP_DIR"/admin_cookies.txt; do [ -e "$f" ] && flag "database copy or cookies left in the app folder: $f"; done
  if [ "$bad" = 1 ]; then
    echo
    echo "${R}This server is not a clean install. Real data and new secrets must not go here.${N}"
    echo "Ask AOS for a NEW VM (Ubuntu 24.04), keep this one untouched as evidence/rollback, and run bootstrap there."
    [ -n "${ALLOW_DIRTY:-}" ] && { warn "ALLOW_DIRTY set: continuing anyway (not recommended)"; return 0; }
    return 1
  fi
  echo "  ${G}clean${N}: no hidden start-up programs, no miner-like processes, no old application"
}

step_harden(){
  local h
  for h in "$(dirname "$(readlink -f "$0")")/harden.sh" "$APP_DIR/ops/server/harden.sh"; do
    [ -f "$h" ] && { bash "$h"; return; }
  done
  die "harden.sh not found: copy it next to bootstrap.sh (scp ops/server/harden.sh psf-base:~/)"
}

step_system(){
  say "1/7 system: packages, Node 22, pm2, psfuser, folders, firewall"
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q
  apt-get -y -q upgrade
  apt-get install -y -q git nginx postgresql postgresql-contrib python3.12 python3.12-venv python3-pip build-essential \
    curl ca-certificates certbot ufw jq libpq-dev \
    libreoffice-writer-nogui libreoffice-calc-nogui libreoffice-impress-nogui   # "Convert to PDF" for staff
  if ! command -v node >/dev/null || [ "$(node -v | sed 's/v\([0-9]*\).*/\1/')" -lt 20 ]; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y -q nodejs
  fi
  command -v pm2 >/dev/null || npm install -g pm2@5
  id "$APP_USER" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$APP_USER"
  install -d -o "$APP_USER" -g "$APP_USER" /opt/apps /var/lib/psf /var/lib/psf/maint /var/backups/psf
  install -d -m 755 /var/www/letsencrypt /var/www/psf-landing
  if [ -f /etc/ssh/sshd_config.d/00-psf-hardening.conf ]; then
    ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw deny 11434/tcp >/dev/null
    echo "firewall: set by harden.sh (SSH from private networks only, 80, 443)"
  else
  local ports p; ports=$(ssh_ports | tr '\n' ' ')
  [ -n "$ports" ] || die "cannot see which port SSH uses: firewall NOT switched on (so you are not locked out). Check: ss -tlnp | grep ssh"
  for p in $ports; do ufw allow "$p/tcp" >/dev/null; done
  ufw allow 'Nginx Full' >/dev/null; ufw deny 11434/tcp >/dev/null; ufw --force enable >/dev/null
  echo "firewall: SSH ${ports% }, 80, 443 open; everything else closed (AI port 11434 closed to the network)"
  fi
  systemctl enable --now postgresql nginx >/dev/null
  echo "node $(node -v), pm2 $(pm2 -v 2>/dev/null | tail -1), python $(python3.12 -V | cut -d' ' -f2), PostgreSQL $(psql -V | awk '{print $3}')"
}

step_db(){
  say "2/7 databases: roles with new passwords, two databases, extensions"
  touch "$SECRETS"; chmod 600 "$SECRETS"
  # shellcheck disable=SC1090
  . "$SECRETS"
  local role db var pw
  for pair in accounts_app:psf_accounts:ACCOUNTS_DB_PASSWORD apex_app:psf_apex:APEX_DB_PASSWORD; do
    IFS=: read -r role db var <<<"$pair"
    pw=${!var:-}
    if [ -z "$pw" ]; then pw=$(openssl rand -base64 30 | tr -d '/+=' | cut -c1-32); echo "$var=$pw" >> "$SECRETS"; fi
    if sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$role'" | grep -q 1; then
      sudo -u postgres psql -q -c "ALTER ROLE $role LOGIN PASSWORD '$pw'"
    else
      sudo -u postgres psql -q -c "CREATE ROLE $role LOGIN PASSWORD '$pw'"
    fi
    sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$db'" | grep -q 1 \
      || sudo -u postgres psql -q -c "CREATE DATABASE $db OWNER $role"
    sudo -u postgres psql -q -d "$db" -c "CREATE EXTENSION IF NOT EXISTS citext" -c "CREATE EXTENSION IF NOT EXISTS pgcrypto"
    echo "$db (owner $role): ready"
  done
  echo "passwords kept in $SECRETS (root only). They go into api/.env in step env."
}

step_key(){
  say "3/7 GitHub deploy key (read-only) for $APP_USER"
  local home; home=$(getent passwd "$APP_USER" | cut -d: -f6)
  if [ ! -f "$home/.ssh/github_deploy" ]; then
    sudo -u "$APP_USER" mkdir -p "$home/.ssh"; chmod 700 "$home/.ssh"
    sudo -u "$APP_USER" ssh-keygen -q -t ed25519 -f "$home/.ssh/github_deploy" -N "" -C "psf-server deploy (read-only)"
  fi
  grep -q "IdentityFile ~/.ssh/github_deploy" "$home/.ssh/config" 2>/dev/null \
    || printf 'Host github.com\n  IdentityFile ~/.ssh/github_deploy\n  IdentitiesOnly yes\n' | sudo -u "$APP_USER" tee -a "$home/.ssh/config" >/dev/null
  chown "$APP_USER:$APP_USER" "$home/.ssh/config"; chmod 600 "$home/.ssh/config"
  grep -q '^github.com ' "$home/.ssh/known_hosts" 2>/dev/null \
    || sudo -u "$APP_USER" -H ssh-keyscan -t ed25519 github.com 2>/dev/null | sudo -u "$APP_USER" tee -a "$home/.ssh/known_hosts" >/dev/null
  until sudo -u "$APP_USER" -H ssh -o BatchMode=yes -T git@github.com 2>&1 | grep -q "successfully authenticated"; do
    echo
    echo "Add this key on GitHub: psf-org/psf-website → Settings → Deploy keys → Add deploy key"
    echo "Title: psf-server · leave \"Allow write access\" UNticked · paste:"
    echo; cat "$home/.ssh/github_deploy.pub"; echo
    read -r -p "Press Enter when it is added (Ctrl+C to stop) " _
  done
  echo "GitHub accepts the deploy key"
}

step_code(){
  say "4/7 code: clone $REF into $APP_DIR, Python venv, front-end packages"
  if [ -d "$APP_DIR/.git" ]; then as_app "git fetch --prune origin && git checkout -q $REF && git reset -q --hard origin/$REF"
  else sudo -u "$APP_USER" -H git clone -q --branch "$REF" "$REPO" "$APP_DIR"; fi
  as_app "git log -1 --format='commit %h %s (%cr)'"
  as_app "[ -x api/.venv/bin/python ] || python3.12 -m venv api/.venv; api/.venv/bin/pip install -q --upgrade pip; api/.venv/bin/pip install -q -r api/requirements.txt"
  as_app "(cd web && $PNPM install --frozen-lockfile --silent) && (cd web-apex && $PNPM install --frozen-lockfile --silent)"
  echo "Python and Node packages installed"
}

step_env(){
  say "5/7 settings: api/.env, web/.env.local, web-apex/.env.local (new secrets)"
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
    echo "InTouch SMS (the NEW password, rotated at go-live). Press Enter twice to leave SMS off for now."
    read -r -p "  InTouch username: " sms_user || true
    read -r -s -p "  InTouch password: " sms_pw || true; echo
  fi
  ACC_PW="$ACCOUNTS_DB_PASSWORD" APX_PW="$APEX_DB_PASSWORD" SMS_USER="$sms_user" SMS_PW="$sms_pw" \
  sudo -u "$APP_USER" -H --preserve-env=ACC_PW,APX_PW,SMS_USER,SMS_PW python3 - "$APP_DIR" <<'PY'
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
    "PUBLIC_SITE_URL": "https://psf.org.rw", "ACCOUNTS_SITE_URL": "https://accounts.psf.org.rw",
    "PUBLIC_REVALIDATE_URL": "http://127.0.0.1:3001/api/revalidate",
    "UPLOAD_ROOT": "./uploads", "BACKUP_DIR": "/var/backups/psf",
}
keep = {"SECRET_KEY", "SIGNING_PEPPER"}   # generated once, never replaced (SIGNING_PEPPER must never change)
if os.environ.get("SMS_PW"):
    api.update(SMS_PROVIDER="intouch", INTOUCH_SMS_USERNAME=os.environ["SMS_USER"], INTOUCH_SMS_PASSWORD=os.environ["SMS_PW"])
elif not current("api/.env", "INTOUCH_SMS_PASSWORD"):
    api["SMS_PROVIDER"] = "log"
edit("api/.env", api, only_if_empty=keep)
edit("web-apex/.env.local", {"REVALIDATE_SECRET": reval, "NEXT_PUBLIC_SITE_URL": "https://psf.org.rw",
                             "API_INTERNAL_URL": "http://127.0.0.1:8000"})
edit("web/.env.local", {"API_INTERNAL_URL": "http://127.0.0.1:8000", "NEXT_PUBLIC_PUBLIC_SITE_URL": "https://psf.org.rw"})
left = [l.split("=")[0] for l in open(os.path.join(root, "api/.env")) if "CHANGE_ME" in l]
print("api/.env ready" + (f" (still CHANGE_ME: {', '.join(left)})" if left else ""))
PY
  as_app "api/.venv/bin/python tools/migrate.py up && (cd api && .venv/bin/python -c 'import app.main' && echo 'API imports OK')"
  grep -q '^SMS_PROVIDER=intouch' "$APP_DIR/api/.env" && echo "SMS: InTouch (real messages)" || warn "SMS: log only (no real SMS). Run 'sudo bash $0 env' again later to add the InTouch account."
  warn "Keep a copy of SIGNING_PEPPER from $APP_DIR/api/.env in the PSF password safe: it must never change."
}

step_data(){
  local f=${1:-}
  say "data: restore your laptop's databases and uploads"
  [ -f "$f" ] || die "give the archive: sudo bash $0 data ~/psf-data-<date>.tgz   (made on the laptop with: bash tools/db_move.sh export)"
  local tmp=/tmp/psf-data-import.tgz
  install -m 600 -o "$APP_USER" -g "$APP_USER" "$f" "$tmp"
  as_app "pm2 stop all >/dev/null 2>&1 || true; bash tools/db_move.sh import $tmp"
  shred -u "$tmp"
  echo "Imported. Delete the uploaded copy too:  shred -u $f"
  as_app "pm2 start ops/pm2/ecosystem.config.cjs >/dev/null 2>&1 && pm2 save >/dev/null" || true
}

step_start(){
  say "6/7 start: API, build both sites, pm2 at boot"
  as_app "pm2 startOrReload ops/pm2/ecosystem.config.cjs --only psf-api >/dev/null && sleep 4 && curl -sf 127.0.0.1:8000/api/v1/health && echo"
  as_app "(cd web && $PNPM build >/tmp/psf-build-web.log 2>&1 || { tail -30 /tmp/psf-build-web.log; exit 1; }) && echo 'dashboard built'"
  as_app "(cd web-apex && $PNPM build >/tmp/psf-build-apex.log 2>&1 || { tail -30 /tmp/psf-build-apex.log; exit 1; }) && echo 'public site built'"
  as_app "pm2 startOrReload ops/pm2/ecosystem.config.cjs >/dev/null && pm2 save >/dev/null && pm2 ls"
  local home; home=$(getent passwd "$APP_USER" | cut -d: -f6)
  env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$APP_USER" --hp "$home" >/dev/null && echo "pm2 starts at boot (pm2-$APP_USER.service)"
}

step_web(){
  say "7/7 web: nginx, maintenance page, temporary certificates until DNS points here"
  local d
  for d in "${DOMAINS[@]}"; do
    if [ ! -e "/etc/ssl/managed/live/$d/fullchain.pem" ]; then
      install -d "/etc/ssl/managed/live/$d"
      openssl req -x509 -nodes -newkey rsa:2048 -days 14 -subj "/CN=$d" -addext "subjectAltName=DNS:$d" \
        -keyout "/etc/ssl/managed/live/$d/privkey.pem" -out "/etc/ssl/managed/live/$d/fullchain.pem" 2>/dev/null
      chmod 600 "/etc/ssl/managed/live/$d/privkey.pem"; echo "temporary self-signed certificate for $d (14 days)"
    fi
  done
  as_app "python3 ops/landing/build.py >/dev/null && echo 'maintenance page built'"
  (cd "$APP_DIR" && bash ops/landing/install.sh install >/dev/null && echo "landing/maintenance service installed")
  (cd "$APP_DIR" && bash ops/nginx/install.sh)
  for d in psf.org.rw accounts.psf.org.rw; do
    printf '  https://%-22s → %s\n' "$d" "$(curl -sk -o /dev/null -w '%{http_code}' --resolve "$d:443:127.0.0.1" "https://$d/")"
  done
  echo "Now ask AOS to point psf.org.rw, www.psf.org.rw and accounts.psf.org.rw at this server, then: sudo bash $0 certs"
}

step_certs(){
  say "certificates: Let's Encrypt (free) for the three names"
  # Behind AOS's NAT the server's outgoing address (what ipify shows) differs from the public one in DNS, so the DNS
  # check only warns; Let's Encrypt itself proves the names reach this server (port 80) or refuses safely.
  local pub d ip
  pub=$(curl -s -m 8 https://api.ipify.org || true)
  for d in "${DOMAINS[@]}"; do
    ip=$(getent ahostsv4 "$d" | awk 'NR==1{print $1}')
    printf '  %-22s DNS %-16s (this server goes out as %s)\n' "$d" "${ip:-none}" "${pub:-?}"
  done
  [ -f "$APP_DIR/ops/ssl/free-ssl.sh" ] || die "run step code first (ops/ssl/free-ssl.sh comes with the repository)"
  CERT_EMAIL="$EMAIL" bash "$APP_DIR/ops/ssl/free-ssl.sh" fix
  echo "Free certificates renew by themselves (certbot.timer). The paid AOS wildcard later: ops/ssl/aos-cert.sh."
}

step_timers(){
  say "timers: nightly backup, AI memory refresh, auto-deploy of main every 3 minutes"
  [ -d "$APP_DIR/ops/systemd" ] || die "$APP_DIR has no ops/systemd: the new code is not here. Run: sudo bash $0 code   (on the NEW server)"
  cp "$APP_DIR"/ops/systemd/psf-backup.* "$APP_DIR"/ops/systemd/psf-autodeploy.* "$APP_DIR"/ops/systemd/psf-ai-refresh.* /etc/systemd/system/
  [ -f /etc/psf-backup.env ] || install -m 600 "$APP_DIR/ops/backup/psf-backup.env.example" /etc/psf-backup.env
  install -m 755 "$APP_DIR/ops/security/psf_watch.py" /usr/local/sbin/psf-watch
  cp "$APP_DIR"/ops/systemd/psf-watch*.service "$APP_DIR"/ops/systemd/psf-watch*.timer /etc/systemd/system/
  if [ ! -f /etc/psf-watch.env ]; then
    install -m 600 /dev/null /etc/psf-watch.env
    { echo "# psf-watch alerts (root only). Phones comma-separated, e.g. 0788xxxxxx,0784xxxxxx"
      echo "ALERT_PHONES="
      grep -E '^INTOUCH_SMS_(USERNAME|PASSWORD|SENDER|API_URL)=' "$APP_DIR/api/.env" 2>/dev/null || true; } >> /etc/psf-watch.env
  fi
  systemctl daemon-reload
  systemctl enable --now psf-backup.timer psf-autodeploy.timer psf-ai-refresh.timer psf-watch.timer psf-watch-daily.timer >/dev/null
  /usr/local/sbin/psf-watch baseline >/dev/null && echo "psf-watch: baseline taken; set ALERT_PHONES in /etc/psf-watch.env, then: sudo psf-watch test-alert"
  systemctl list-timers 'psf-*' --no-pager
}

step_ai(){
  say "ai: private PSF assistant model (Ollama + ${AI_MODEL:-qwen2.5:1.5b}), reachable only from this server"
  [ -f "$APP_DIR/api/.env" ] || die "run step env first"
  local model=${AI_MODEL:-qwen2.5:1.5b} od=/etc/systemd/system/ollama.service.d
  command -v ollama >/dev/null || curl -fsSL https://ollama.com/install.sh | sh
  install -d "$od"
  rm -f "$od/20-offline.conf"; systemctl daemon-reload; systemctl restart ollama   # internet only while pulling
  for _ in $(seq 1 20); do curl -sf 127.0.0.1:11434/api/version >/dev/null && break; sleep 1; done
  ollama pull "$model"
  cat > "$od/10-psf.conf" <<'CONF'
[Service]
# PSF: listen on this server only, one model and one question at a time, lower priority than the website
Environment=OLLAMA_HOST=127.0.0.1:11434
Environment=OLLAMA_NUM_PARALLEL=1
Environment=OLLAMA_MAX_LOADED_MODELS=1
Environment=OLLAMA_KEEP_ALIVE=30m
Nice=10
CPUWeight=20
MemoryMax=3G
CONF
  cat > "$od/20-offline.conf" <<'CONF'
[Service]
# PSF: the model may not talk to the internet at all; only programs on this server can reach it.
# To download a newer model, run "sudo bash bootstrap.sh ai" again (it lifts this for the download only).
IPAddressDeny=any
IPAddressAllow=localhost
CONF
  systemctl daemon-reload; systemctl restart ollama
  for _ in $(seq 1 20); do curl -sf 127.0.0.1:11434/api/version >/dev/null && break; sleep 1; done
  ss -Htln | grep -q '127.0.0.1:11434' || die "Ollama is not listening on 127.0.0.1:11434"
  ss -Htln | grep -qE '(0\.0\.0\.0|\*|\[::\]):11434' && die "Ollama listens on the network: check $od"
  as_app "grep -q '^AI_PROVIDER=' api/.env && sed -i 's/^AI_PROVIDER=.*/AI_PROVIDER=ollama/' api/.env || echo 'AI_PROVIDER=ollama' >> api/.env
          grep -q '^AI_MODEL=' api/.env && sed -i 's/^AI_MODEL=.*/AI_MODEL=$model/' api/.env || echo 'AI_MODEL=$model' >> api/.env"
  as_app "pm2 restart psf-api --update-env >/dev/null 2>&1 || true"
  local t0 t1; t0=$(date +%s)
  curl -s -m 60 127.0.0.1:11434/api/generate -d "{\"model\":\"$model\",\"prompt\":\"Say OK\",\"stream\":false,\"options\":{\"num_predict\":5}}" >/dev/null || true
  t1=$(date +%s)
  echo "model $model ready (first answer took $((t1-t0)) s; later ones are faster while it stays loaded)"
  echo "privacy: listens on 127.0.0.1 only, firewall closes 11434, systemd blocks all its internet traffic"
  echo "speed: the website never waits more than AI_LLM_TIMEOUT (12 s) and skips the model when it is busy"
  echo "switch off: set AI_PROVIDER=builtin in api/.env, then: sudo -iu psfuser pm2 restart psf-api --update-env"
}

step_check(){
  say "check"
  local row
  row(){ printf '  %-34s %s\n' "$1" "$2"; }
  yes(){ printf '%sdone%s' "$G" "$N"; }; no(){ printf '%smissing%s  → %s' "$R" "$N" "$1"; }
  id "$APP_USER" >/dev/null 2>&1 && row "user $APP_USER" "$(yes)" || row "user $APP_USER" "$(no 'step system')"
  command -v node >/dev/null && command -v pm2 >/dev/null && row "node + pm2" "$(yes)" || row "node + pm2" "$(no 'step system')"
  sudo -u postgres psql -tAc "SELECT count(*) FROM pg_database WHERE datname IN ('psf_accounts','psf_apex')" 2>/dev/null | grep -q 2 \
    && row "databases" "$(yes)" || row "databases" "$(no 'step db')"
  [ -d "$APP_DIR/.git" ] && row "code ($(cd "$APP_DIR" && sudo -u "$APP_USER" git log -1 --format=%h 2>/dev/null))" "$(yes)" || row "code" "$(no 'step key, step code')"
  [ -f "$APP_DIR/api/.env" ] && ! grep -q CHANGE_ME "$APP_DIR/api/.env" && grep -qE '^SECRET_KEY=.{32,}' "$APP_DIR/api/.env" \
    && row "api/.env" "$(yes)" || row "api/.env" "$(no 'step env')"
  [ -f "$APP_DIR/web/.next/BUILD_ID" ] && [ -f "$APP_DIR/web-apex/.next/BUILD_ID" ] && row "both sites built" "$(yes)" || row "both sites built" "$(no 'step start')"
  local online; online=$(sudo -u "$APP_USER" -H pm2 jlist 2>/dev/null | jq '[.[]|select(.pm2_env.status=="online")]|length' 2>/dev/null || echo 0)
  [ "${online:-0}" -ge 3 ] && row "pm2 apps online" "$(yes) ($online)" || row "pm2 apps online" "$(no "step start (online: ${online:-0})")"
  [ -L /etc/nginx/sites-enabled/05-psf-apex.conf ] && row "nginx sites" "$(yes)" || row "nginx sites" "$(no 'step web')"
  local iss; iss=$(openssl x509 -noout -issuer -in /etc/ssl/managed/live/psf.org.rw/fullchain.pem 2>/dev/null | sed -E 's/.*CN ?= ?//')
  case "$iss" in ""|psf.org.rw) row "real certificate" "$(no 'step certs (after DNS)')" ;; *) row "real certificate" "$(yes) ($iss)" ;; esac
  systemctl is-active -q psf-autodeploy.timer 2>/dev/null && row "auto-deploy + backup timers" "$(yes)" || row "auto-deploy + backup timers" "$(no 'step timers')"
  if grep -q '^AI_PROVIDER=ollama' "$APP_DIR/api/.env" 2>/dev/null; then
    ss -Htln 2>/dev/null | grep -q '127.0.0.1:11434' && row "private AI (Ollama, local only)" "$(yes)" || row "private AI" "$(no 'step ai')"
  else row "private AI" "off (optional: step ai)"; fi
  local h; h=$(curl -sk -m 8 --resolve psf.org.rw:443:127.0.0.1 https://psf.org.rw/api/v1/health/db || true)
  echo "$h" | grep -q '"ok"' && row "API + database via nginx" "$(yes)" || row "API + database via nginx" "$(no 'pm2 logs psf-api')"
  sudo -u "$APP_USER" psql "$(grep '^DATABASE_URL=' "$APP_DIR/api/.env" 2>/dev/null | cut -d= -f2- | sed 's/+asyncpg//')" -tAc "SELECT count(*) FROM accounts" 2>/dev/null \
    | awk '{ if ($1>5) print "  staff accounts in the database     " $1; else print "  staff accounts in the database     \033[1;33mfew (" $1 ")\033[0m → step data <archive>" }' || true
}

cmd=${1:-check}; shift || true
case "$cmd" in
  system) step_system ;; db) step_db ;; key) step_key ;; code) step_code ;; env) step_env ;;
  data) step_preflight; step_data "${1:-}" ;; start) step_start ;; web) step_web ;; certs) step_certs ;; timers) step_timers ;;
  check) step_check ;; ai) step_ai ;; preflight) step_preflight ;; harden) step_harden ;;
  all) step_preflight; step_harden; step_system; step_db; step_key; step_code; step_env
       [ -n "${1:-}" ] && step_data "$1"
       step_start; step_web; step_check
       echo; echo "Next: after DNS points here: sudo bash $0 certs  ·  then: sudo bash $0 timers" ;;
  *) sed -n 2,16p "$0"; exit 1 ;;
esac
