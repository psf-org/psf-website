#!/usr/bin/env bash
# Intern sandboxes and child-site backup folders on the PSF server (GUIDE-024). Run as psfadmin with sudo.
#
#   sudo bash sandbox.sh add <name> <public-key-file>     an intern space: Linux user sbx-<name>, folder
#                                                         /srv/psf/sandbox/<name>, PostgreSQL database sbx_<name>,
#                                                         a private port (127.0.0.1:<port>), CPU 1 core / RAM 1 GB / 200 tasks
#   sudo bash sandbox.sh remove <name>                    archive the folder + database to /srv/psf/backups/server, then delete
#   sudo bash sandbox.sh list                             who has what, disk used
#   sudo bash sandbox.sh backup-site <site> <public-key-file>
#                                                         a child site (e.g. umwiherero) may upload its backups/snapshots by
#                                                         SFTP only, into /srv/psf/backups/child-sites/<site>/incoming
#   sudo bash sandbox.sh help
#
# What interns can do: SSH in (from the PSF/VPN network, with their key), run their app on THEIR port on 127.0.0.1,
# use THEIR database, upload files/configs into their folder. What they cannot do: sudo, read the website or other
# sandboxes, reach the website's databases, open ports to the internet, use more than their CPU/memory share.
# To show an intern app to others, an admin adds an nginx site later (e.g. <name>.sandbox.psf.org.rw → their port).
set -Eeuo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
BASE=/srv/psf/sandbox
CHILD=/srv/psf/backups/child-sites
REG=/srv/psf/sandbox/.registry
PORT0=9100
die(){ echo "ERROR: $*" >&2; exit 1; }
valid(){ [[ "$1" =~ ^[a-z][a-z0-9-]{1,20}$ ]] || die "name: lowercase letters, digits, '-', 2-21 characters"; }
key(){ [ -f "$1" ] && grep -qE '^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp256) ' "$1" || die "$1 is not a public SSH key (.pub)"; }
touch "$REG"; chmod 600 "$REG"

add(){
  local n=$1 kf=$2 u="sbx-$1" home="$BASE/$1" port uid pw
  valid "$n"; key "$kf"
  id "$u" >/dev/null 2>&1 && die "$u already exists"
  port=$PORT0; while grep -q " $port$" "$REG" || ss -Htln | grep -q ":$port "; do port=$((port+1)); done
  useradd -m -d "$home" -s /bin/bash -G psf-sandbox -c "Sandbox $n" "$u"
  passwd -l "$u" >/dev/null
  chmod 750 "$home"
  install -d -m 700 -o "$u" -g "$u" "$home/.ssh" "$home/app" "$home/uploads" "$home/backups"
  install -m 600 -o "$u" -g "$u" "$kf" "$home/.ssh/authorized_keys"
  uid=$(id -u "$u")
  install -d "/etc/systemd/system/user-$uid.slice.d"
  printf '[Slice]\nCPUQuota=100%%\nMemoryMax=1G\nTasksMax=200\n' > "/etc/systemd/system/user-$uid.slice.d/50-psf-sandbox.conf"
  systemctl daemon-reload
  pw=$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-24)
  sudo -u postgres psql -q -c "CREATE ROLE \"sbx_$n\" LOGIN PASSWORD '$pw' NOSUPERUSER NOCREATEDB NOCREATEROLE CONNECTION LIMIT 5"
  sudo -u postgres psql -q -c "CREATE DATABASE \"sbx_$n\" OWNER \"sbx_$n\""
  sudo -u postgres psql -q -c "REVOKE CONNECT ON DATABASE \"sbx_$n\" FROM PUBLIC"
  cat > "$home/README.txt" <<EOF
Your PSF sandbox ($n)
  folder    : $home   (app/, uploads/, backups/)
  database  : postgresql://sbx_$n:$pw@127.0.0.1:5432/sbx_$n
  your port : $port  (run your app on 127.0.0.1:$port only)
  limits    : 1 CPU core, 1 GB memory, 200 processes. No sudo.
  upload    : scp/rsync to $u@<server>:$home/uploads/   (port 2223, your key)
  database dump in: psql "postgresql://sbx_$n:...@127.0.0.1/sbx_$n" < file.sql
Ask the PSF admin to publish your app on a web address when it is ready.
EOF
  chown "$u:$u" "$home/README.txt"; chmod 600 "$home/README.txt"
  echo "$n $u $port" >> "$REG"
  echo "Sandbox $n ready: user $u, folder $home, port $port, database sbx_$n (details in $home/README.txt, readable by the intern)."
}

remove(){
  local n=$1 u="sbx-$1" stamp; valid "$n"
  id "$u" >/dev/null 2>&1 || die "no sandbox $n"
  stamp=$(date +%Y%m%d-%H%M)
  tar -C "$BASE" -czf "/srv/psf/backups/server/sandbox-$n-$stamp.tar.gz" "$n"
  sudo -u postgres pg_dump "sbx_$n" | gzip > "/srv/psf/backups/server/sandbox-$n-$stamp.sql.gz" || true
  pkill -u "$u" || true
  sudo -u postgres psql -q -c "DROP DATABASE IF EXISTS \"sbx_$n\"" -c "DROP ROLE IF EXISTS \"sbx_$n\""
  rm -rf "/etc/systemd/system/user-$(id -u "$u").slice.d"; systemctl daemon-reload
  userdel -r "$u" 2>/dev/null || userdel "$u"
  sed -i "/^$n /d" "$REG"
  echo "Sandbox $n removed. Archive: /srv/psf/backups/server/sandbox-$n-$stamp.{tar.gz,sql.gz}"
}

backup_site(){
  local s=$1 kf=$2 u="bk-$1"; valid "$s"; key "$kf"
  id "$u" >/dev/null 2>&1 && die "$u already exists"
  useradd -M -d "/" -s /usr/sbin/nologin -G psf-backup -c "Backups of $s" "$u"
  passwd -l "$u" >/dev/null
  install -d -m 755 -o root -g root "$CHILD/$u"                     # chroot: root-owned
  install -d -m 700 -o "$u" -g "$u" "$CHILD/$u/incoming" "$CHILD/$u/.ssh"
  install -m 600 -o "$u" -g "$u" "$kf" "$CHILD/$u/.ssh/authorized_keys"
  install -d -m 755 /etc/ssh/authorized_keys.d
  install -m 644 "$kf" "/etc/ssh/authorized_keys.d/$u"
  grep -q 'AuthorizedKeysFile .ssh/authorized_keys /etc/ssh/authorized_keys.d/%u' /etc/ssh/sshd_config.d/00-psf-hardening.conf 2>/dev/null \
    || sed -i '1a AuthorizedKeysFile .ssh/authorized_keys /etc/ssh/authorized_keys.d/%u' /etc/ssh/sshd_config.d/00-psf-hardening.conf
  sshd -t && systemctl reload ssh
  echo "Child site $s: sftp -P 2223 $u@<server>  → put files into incoming/  (SFTP only, sees nothing else)."
}

list(){
  printf '%-16s %-20s %-6s %s\n' NAME USER PORT DISK
  while read -r n u p; do [ -n "$n" ] && printf '%-16s %-20s %-6s %s\n' "$n" "$u" "$p" "$(du -sh "$BASE/$n" 2>/dev/null | cut -f1)"; done < "$REG"
  echo; echo "Child-site backup folders:"; for d in "$CHILD"/bk-*; do [ -d "$d" ] && echo "  $(basename "$d")  $(du -sh "$d/incoming" | cut -f1)"; done; true
}

case "${1:-help}" in
  add) add "${2:?name}" "${3:?public key file}" ;;
  remove) remove "${2:?name}" ;;
  list) list ;;
  backup-site) backup_site "${2:?site}" "${3:?public key file}" ;;
  *) sed -n '2,17p' "$0" ;;
esac
