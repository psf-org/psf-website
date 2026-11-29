#!/usr/bin/env bash
# PSF server inventory. READ-ONLY. Run as psfadmin:
#   sudo bash server_inventory.sh | tee ~/server-inventory-$(date +%F_%H%M).txt
# Prints users, privileges, packages, services, ports, nginx, certificates, databases, apps, cron.
set -u
[ "$(id -u)" -eq 0 ] || { echo "Run with sudo"; exit 1; }
export PGPASSWORD="${PGPASSWORD:-localdev}"
h(){ printf '\n==================== %s ====================\n' "$1"; }

h "host"
hostnamectl 2>/dev/null | grep -E 'Static hostname|Operating System|Kernel'
uptime; free -h | head -2; df -h / | tail -1
ip -4 -o addr show | awk '{print $2, $4}'
echo "public egress IP: $(curl -s -m5 https://ifconfig.me || echo n/a)"
echo "reboot required: $([ -f /var/run/reboot-required ] && echo yes || echo no)"

h "login users (uid >= 1000) and their groups"
getent passwd | awk -F: '$3>=1000 && $3<65534 {print $1}' | while read -r u; do
  printf '%-14s groups=%-40s shell=%s last=%s\n' "$u" "$(id -nG "$u" | tr ' ' ',')" "$(getent passwd "$u" | cut -d: -f7)" "$(lastlog -u "$u" | tail -1 | awk '{print $4,$5,$6,$9}')"
done
echo "members of sudo: $(getent group sudo | cut -d: -f4)"
echo "members of docker: $(getent group docker | cut -d: -f4)"

h "sudo rules"
grep -vE '^\s*(#|$)' /etc/sudoers 2>/dev/null | grep -v Defaults
for f in /etc/sudoers.d/*; do [ -f "$f" ] && { echo "-- $f"; grep -vE '^\s*(#|$)' "$f"; }; done

h "ssh server settings"
sshd -T 2>/dev/null | grep -Ei '^(port|permitrootlogin|passwordauthentication|pubkeyauthentication|allowusers|allowgroups|maxauthtries) '
for d in /root /home/*; do [ -f "$d/.ssh/authorized_keys" ] && printf '%-22s %s key(s)\n' "$d" "$(grep -c . "$d/.ssh/authorized_keys")"; done

h "firewall"
ufw status verbose 2>/dev/null | head -25
systemctl is-active fail2ban 2>/dev/null | sed 's/^/fail2ban: /'
fail2ban-client status 2>/dev/null | tail -2

h "package versions"
for c in "nginx -v" "psql --version" "node -v" "npm -v" "python3 --version" "git --version" "certbot --version" "php -v" "mysql --version" "redis-server --version" "docker --version"; do
  set -- $c; command -v "$1" >/dev/null 2>&1 && printf '%-18s %s\n' "$1" "$($c 2>&1 | head -1)" || printf '%-18s not installed\n' "$1"
done
sudo -u psfuser -H bash -lc 'printf "%-18s %s\n" "pnpm (psfuser)" "$(pnpm -v 2>/dev/null || echo none)"; printf "%-18s %s\n" "pm2 (psfuser)" "$(pm2 -v 2>/dev/null || echo none)"; printf "%-18s %s\n" "node (psfuser)" "$(command -v node) $(node -v 2>/dev/null)"'

h "running services (non-default)"
systemctl list-units --type=service --state=running --no-pager --plain | awk '{print $1}' | grep -vE '^(systemd-|dbus|cron|rsyslog|polkit|ssh|getty|serial|user@|multipathd|udisks|networkd|ModemManager|unattended|packagekit|snapd|irqbalance|accounts-daemon|LOAD|UNIT)' | grep -v '^$'

h "listening ports"
ss -ltnp | awk 'NR==1 || /LISTEN/' | sed -E 's/users:\(\("([^"]+)".*/\1/'

h "pm2 (psfuser)"
sudo -u psfuser -H bash -lc 'pm2 list --no-color' 2>&1 | head -20
systemctl is-enabled pm2-psfuser 2>/dev/null | sed 's/^/pm2-psfuser at boot: /'

h "nginx sites-enabled (server_name -> upstream)"
for f in /etc/nginx/sites-enabled/*; do
  printf '%-36s names=%s  upstream=%s\n' "$(basename "$f")" "$(grep -hoE 'server_name[^;]+' "$f" | awk '{$1=""; print}' | sort -u | tr '\n' ' ')" "$(grep -hoE '(proxy_pass|root|fastcgi_pass)[^;]+' "$f" | awk '{print $2}' | sort -u | tr '\n' ' ')"
done
ls /etc/nginx/snippets/ 2>/dev/null | tr '\n' ' '; echo
nginx -t 2>&1 | tail -1

h "certificates used by nginx"
for f in $(grep -RhoE 'ssl_certificate[[:space:]]+[^;]+' /etc/nginx/sites-enabled /etc/nginx/snippets 2>/dev/null | awk '{print $2}' | sort -u); do
  printf -- '-- %s -> %s\n' "$f" "$(readlink -f "$f")"
  openssl x509 -noout -subject -issuer -enddate -ext subjectAltName -in "$f" 2>&1 | grep -vE '^X509v3' | sed 's/^/   /'
done

h "postgres: roles, databases, sizes"
sudo -u postgres psql -X -q -c "SELECT rolname, rolsuper, rolcreaterole, rolcreatedb, rolcanlogin FROM pg_roles WHERE rolname !~ '^pg_' ORDER BY 1"
sudo -u postgres psql -X -q -c "SELECT datname, pg_get_userbyid(datdba) AS owner, pg_size_pretty(pg_database_size(datname)) AS size FROM pg_database WHERE NOT datistemplate ORDER BY 1"
grep -vE '^\s*(#|$)' "$(sudo -u postgres psql -XAtc 'SHOW hba_file')" 2>/dev/null
sudo -u postgres psql -XAtc "SHOW listen_addresses" | sed 's/^/listen_addresses: /'

h "app folders"
ls -la /opt/apps 2>/dev/null
for d in /opt/apps/psf-site /opt/apps/booking-suite; do [ -d "$d" ] && { echo "-- $d"; sudo -u psfuser git -C "$d" log -1 --oneline 2>/dev/null; du -sh "$d" 2>/dev/null; }; done
U=/opt/apps/psf-site/api/uploads
[ -d "$U" ] && { echo "-- uploads: $(find "$U" -type f | wc -l) files, $(du -sh "$U" | cut -f1)"; find "$U" -mindepth 1 -maxdepth 1 -type d -exec sh -c 'printf "   %-28s %s files\n" "$(basename "$1")" "$(find "$1" -type f | wc -l)"' _ {} \; ; }
find /opt/apps -maxdepth 3 \( -name '*.dump' -o -name '*.sql' -o -name '*cookies*' -o -name '.env' -o -name '*.env' \) -printf '   sensitive file: %p (%u, %m)\n' 2>/dev/null

h "account access in the apps (psf_accounts)"
psql -h 127.0.0.1 -U accounts_app -d psf_accounts -X -q -c "
  SELECT r.role_code, r.role_name, r.is_active,
         count(DISTINCT a.user_id) FILTER (WHERE a.status = 'active') AS active_users,
         count(DISTINCT rp.privilege_id) AS privileges
  FROM roles r
  LEFT JOIN accounts a ON a.role_code = r.role_code
  LEFT JOIN role_privileges rp ON rp.role_code = r.role_code
  GROUP BY 1, 2, 3 ORDER BY 1" 2>&1
psql -h 127.0.0.1 -U accounts_app -d psf_accounts -X -q -c "
  SELECT a.user_id, a.username, a.email, a.role_code, a.status, a.last_login_at::date AS last_login
  FROM accounts a JOIN roles r ON r.role_code = a.role_code
  WHERE a.role_code IN ('R01', 'R02') OR r.role_name ILIKE '%admin%' ORDER BY 1" 2>&1

h "scheduled jobs (every user) and timers"
for u in $(cut -d: -f1 /etc/passwd); do c=$(crontab -l -u "$u" 2>/dev/null | grep -vE '^\s*(#|$)') && [ -n "$c" ] && { echo "-- $u"; echo "$c"; }; done
ls /etc/cron.d 2>/dev/null | tr '\n' ' '; echo
systemctl list-timers --no-pager | head -20

h "warning signs from the 30 Oct 2026 incident (empty = clean)"
id pakchoi 2>/dev/null
ls -la /etc/sudoers.d/99-pakchoi /var/tmp/.font-unix /home/psfuser/.tiktouk /tmp/.core-sync 2>/dev/null
ls -d /home/psfuser/.local/share/.cache_* 2>/dev/null
pgrep -af 'core-sync|d1_.*_w1|wd_|dog.sh' 2>/dev/null
command -v docker >/dev/null && docker ps -a --format '{{.Names}} {{.Image}} {{.Status}}' 2>/dev/null | head -25
ss -tnp state established 2>/dev/null | grep -E '45\.153\.34\.148' || true
