#!/usr/bin/env bash
# Full backup of the OLD server before it is formatted (GUIDE-024). Read-only: nothing on the server is changed.
# Run on the old server as psfadmin:
#   sudo bash ~/backup-old-server.sh
# Result: ~psfadmin/psf-old-server-<date>.tar.gz (+ .sha256), then copy it to the laptop: bash tools/pull_old_backup.sh
#
# What it keeps, for reference when rebuilding (configs) and as evidence (logs, the attacker's files):
#   configs  : /etc (nginx, letsencrypt, ssl/managed, ssl/aos, ssh, ufw, fail2ban, audit, sudoers.d, systemd units,
#              cron, logrotate, postgresql, mysql, redis, netplan, hosts …): the whole /etc, small
#   sites    : /var/www, /opt/apps (without node_modules, .next, .venv, caches: they are rebuilt from Git)
#   data     : PostgreSQL (all databases), MySQL (all databases, if installed), Redis dump, PM2 process lists
#   people   : users, groups, sudo rights, authorized_keys, crontabs, shell histories (evidence)
#   system   : installed packages, enabled services, timers, open ports, firewall rules, disk layout
#   evidence : /root/evidence-* (from maintenance-now.sh contain), auth/nginx/system logs, the hidden programs
# The server was compromised: this archive is REFERENCE and EVIDENCE. Never copy its binaries, keys or crontabs back
# onto the new server; the new server is rebuilt from the repository and gets new passwords and keys.
set -uo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
STAMP=$(date +%Y%m%d-%H%M)
W=/root/psf-old-server-$STAMP
OUT=/home/psfadmin/$(basename "$W").tar.gz
mkdir -p "$W"/{system,people,data,logs}
chmod 700 "$W"
say(){ printf '\033[1;32m== %s\033[0m\n' "$*"; }
run(){ "$@" 2>&1 || true; }

say "1/7 system facts"
{
  echo "host: $(hostname)  date: $(date -Is)  kernel: $(uname -r)"; run cat /etc/os-release
  echo; run df -hT; echo; run lsblk; echo; run free -h; echo; run uptime
} > "$W/system/facts.txt"
run dpkg --get-selections > "$W/system/packages-all.txt"
run apt-mark showmanual > "$W/system/packages-manual.txt"
run snap list > "$W/system/snaps.txt"
run systemctl list-unit-files --state=enabled --no-pager > "$W/system/services-enabled.txt"
run systemctl list-units --type=service --state=running --no-pager > "$W/system/services-running.txt"
run systemctl list-timers --all --no-pager > "$W/system/timers.txt"
run ss -tulpn > "$W/system/ports.txt"
run ufw status verbose > "$W/system/ufw.txt"
run iptables-save > "$W/system/iptables.txt"
run ps auxwwf > "$W/system/processes.txt"
run ls -la /proc/*/exe 2>/dev/null | grep -E 'deleted|/tmp/|/dev/shm|\.cache' > "$W/system/suspicious-exe.txt"
run nginx -T > "$W/system/nginx-T.txt"
run certbot certificates > "$W/system/certificates.txt"
run fail2ban-client status > "$W/system/fail2ban.txt"
run npm ls -g --depth=0 > "$W/system/npm-global.txt"

say "2/7 people: users, sudo, keys, crontabs, histories"
cp -a /etc/passwd /etc/group "$W/people/"
run getent passwd | awk -F: '$3>=1000 || $1=="root"' > "$W/people/login-users.txt"
run lastlog > "$W/people/lastlog.txt"
run last -Faiw > "$W/people/last.txt"
for h in /root /home/*; do
  u=$(basename "$h"); d="$W/people/$u"; mkdir -p "$d"
  for f in .ssh/authorized_keys .bash_history .bashrc .profile .bash_profile .pm2/dump.pm2 .config/systemd; do
    [ -e "$h/$f" ] && cp -a "$h/$f" "$d/$(echo "$f" | tr / _)" 2>/dev/null
  done
  run crontab -l -u "$u" > "$d/crontab.txt"
  find "$h" -maxdepth 4 -path '*/.cache/.*' -type f 2>/dev/null | head -200 > "$d/hidden-cache-files.txt"
  find "$h" -maxdepth 4 -path '*/.cache/.*' -type f -size -20M -exec cp --parents -a {} "$d/" \; 2>/dev/null
done
cp -a /var/spool/cron "$W/people/var-spool-cron" 2>/dev/null

say "3/7 /etc (all configuration)"
tar -C / -czf "$W/etc.tar.gz" etc 2>/dev/null

say "4/7 sites and apps (without node_modules, builds and caches)"
tar -C / -czf "$W/var-www.tar.gz" var/www 2>/dev/null
tar -C / -czf "$W/opt-apps.tar.gz" \
  --exclude='node_modules' --exclude='.next' --exclude='.venv' --exclude='__pycache__' --exclude='.pnpm-store' \
  --exclude='.cache' opt/apps 2>/dev/null
[ -d /var/backups/psf-db ] && tar -C / -czf "$W/var-backups-psf-db.tar.gz" var/backups/psf-db 2>/dev/null

say "5/7 databases"
if command -v pg_dumpall >/dev/null; then
  sudo -u postgres pg_dumpall --clean --if-exists 2>/dev/null | gzip > "$W/data/postgresql-all.sql.gz"
  sudo -u postgres psql -Atc "select datname from pg_database where not datistemplate" > "$W/data/postgresql-databases.txt" 2>/dev/null
fi
if command -v mysqldump >/dev/null && systemctl is-active --quiet mysql; then
  mysqldump --defaults-file=/etc/mysql/debian.cnf --all-databases --single-transaction --routines --events 2>/dev/null \
    | gzip > "$W/data/mysql-all.sql.gz" || echo "mysql dump failed (needs the root password): skipped" > "$W/data/mysql-NOTE.txt"
fi
[ -f /var/lib/redis/dump.rdb ] && cp -a /var/lib/redis/dump.rdb "$W/data/redis-dump.rdb"

say "6/7 logs and evidence"
tar -C / -czf "$W/logs/var-log.tar.gz" --exclude='var/log/journal' var/log 2>/dev/null
run journalctl --since "-60 days" -u ssh -u sshd --no-pager > "$W/logs/journal-ssh.txt"
run journalctl --since "-60 days" -p warning --no-pager > "$W/logs/journal-warnings.txt"
for e in /root/evidence-*; do [ -d "$e" ] && cp -a "$e" "$W/"; done
[ -d /var/log/audit ] && run aureport --summary -i > "$W/logs/audit-summary.txt"

say "7/7 pack + checksum"
cat > "$W/README.txt" <<EOF
PSF old server backup ($(hostname), $(date -Is)).
REFERENCE AND EVIDENCE ONLY. The server was compromised. Do not restore binaries, keys, crontabs or home files onto
the new server. Configs are for comparison; the new server is built from the repository (ops/server/bootstrap.sh).
Databases: the website data comes from the laptop export (tools/db_move.sh export), not from these dumps.
EOF
(cd "$W" && find . -type f -exec sha256sum {} + > MANIFEST.sha256)
tar -C /root -czf "$OUT" "$(basename "$W")"
sha256sum "$OUT" > "$OUT.sha256"
chmod 600 "$OUT" "$OUT.sha256"
chown psfadmin:psfadmin "$OUT" "$OUT.sha256" 2>/dev/null
rm -rf "$W"
echo
du -h "$OUT"
cat "$OUT.sha256"
echo "Now on the LAPTOP: bash tools/pull_old_backup.sh   (copies it and checks the sha256). Only then ask AOS to format."
