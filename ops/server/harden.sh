#!/usr/bin/env bash
# Security baseline for the NEW PSF server (GUIDE-024, users per GUIDE-026). Ubuntu 26.04 (also 24.04), as psfadmin,
# after base/start.sh, BEFORE any data arrives (bootstrap.sh "all" runs it first). Safe to run again (it rewrites the same files). Keep your current SSH session open while it runs.
#   sudo bash ~/harden.sh                 # everything below
#   sudo bash ~/harden.sh check           # show what is in place
# Settings (environment): HOSTNAME_NEW=psf-base  SSH_PORT=2223  SSH_ALLOW_FROM="10.0.0.0/8 172.16.0.0/12 192.168.0.0/16"
#
# What it does, and why (the old server's weak points, GUIDE-024):
#   users     psfadmin = the only sudo user, SSH key only, does everything through "sudo psf ...".
#             uploader = SSH key only, no sudo except "sudo psf" (limited commands; more only while psfadmin grants
#             temporary access, which ends by itself and is recorded). psfapp = the website's service user: no
#             password, no shell, no SSH; nobody logs in as it (psf runs things as it). No psfuser, no "runner".
#             Groups decide who may SSH: psf-ssh (psfadmin, uploader), psf-sandbox (interns), psf-sftp (child sites:
#             SFTP only, locked in a folder). psf-backup only lets people READ backups: it never limits SSH.
#   ssh       port 2223, keys only, no root, 3 tries, modern ciphers, no agent/X11 forwarding, socket activation off,
#             reachable only from the PSF/VPN private networks (SSH_ALLOW_FROM).
#   firewall  in: SSH (private networks only), 80, 443. Everything else closed (databases, AI, app ports stay local).
#   fail2ban  SSH (3 tries → 1 h, growing), repeat offenders (1 week), nginx scanners and floods.
#   updates   security updates installed automatically every night.
#   kernel    network and memory hardening (sysctl), /dev/shm without exec, no core dumps.
#   audit     auditd records changes to users, sudo, SSH, cron, systemd, nginx and the website's .env.
#   logs      journald kept on disk (1 GB max).
#   layout    /srv/psf/{backups/server, backups/child-sites, sandbox, shared}  (see ops/server/sandbox.sh)
set -Eeuo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }
HOSTNAME_NEW=${HOSTNAME_NEW:-psf-base}
SSH_PORT=${SSH_PORT:-2223}
SSH_ALLOW_FROM=${SSH_ALLOW_FROM:-"10.0.0.0/8 172.16.0.0/12 192.168.0.0/16"}
ADMIN=${ADMIN_USER:-psfadmin}
APP_USER=psfapp
UPLOADER=uploader
G=$'\033[1;32m'; R=$'\033[1;31m'; N=$'\033[0m'
say(){ printf '%s== %s%s\n' "$G" "$*" "$N"; }
die(){ printf '%sERROR: %s%s\n' "$R" "$*" "$N" >&2; exit 1; }
trap 'printf "%sSTOPPED at line %s: %s%s\n" "$R" "$LINENO" "$BASH_COMMAND" "$N" >&2' ERR

check(){
  echo "host        $(hostname)  ($(lsb_release -ds 2>/dev/null))"
  echo "ssh         $(sshd -T 2>/dev/null | grep -E '^(port|permitrootlogin|passwordauthentication|allowgroups) ' | tr '\n' ' ')"
  echo "firewall    $(ufw status | head -1)"; ufw status | sed -n '5,20p' | sed 's/^/            /'
  echo "fail2ban    $(fail2ban-client status 2>/dev/null | tail -1 | sed 's/.*://')"
  echo "updates     $(systemctl is-active unattended-upgrades) (security, nightly)"
  echo "auditd      $(systemctl is-active auditd)   journald: $(journalctl --disk-usage 2>/dev/null | grep -oE '[0-9.]+[KMG]' | head -1)"
  echo "sudo users  $(getent group sudo | cut -d: -f4)"
  echo "uploader    key: $([ -s /home/uploader/.ssh/authorized_keys ] && echo yes || echo 'none yet (sudo psf uploader key <file.pub>)')"
  echo "ssh groups  psf-ssh=$(getent group psf-ssh | cut -d: -f4)  psf-sandbox=$(getent group psf-sandbox | cut -d: -f4)  psf-sftp=$(getent group psf-sftp | cut -d: -f4)"
  echo "psf-watch   $(systemctl is-active psf-watch.timer 2>/dev/null || echo 'not yet (bootstrap.sh timers)')"
}
[ "${1:-}" = check ] && { check; exit 0; }

id "$ADMIN" >/dev/null 2>&1 || die "user $ADMIN does not exist (AOS creates it with your key)"
[ -s "/home/$ADMIN/.ssh/authorized_keys" ] || die "/home/$ADMIN/.ssh/authorized_keys is empty: add your key first, or you will be locked out"

say "1/9 name, time, packages"
hostnamectl set-hostname "$HOSTNAME_NEW"
grep -q "127.0.1.1 $HOSTNAME_NEW" /etc/hosts || echo "127.0.1.1 $HOSTNAME_NEW" >> /etc/hosts
timedatectl set-timezone Africa/Kigali
export DEBIAN_FRONTEND=noninteractive
printf 'DPkg::Lock::Timeout "600";\n' > /etc/apt/apt.conf.d/90psf-lock-wait   # wait (up to 10 min) for the automatic updates instead of failing
apt-get update -q
apt-get install -y -q ufw fail2ban auditd unattended-upgrades apt-listchanges needrestart python3-systemd acl rsync
# things an attacker could use and nobody needs here
for p in telnet rsh-client rsh-redone-client talk ftp; do dpkg -s "$p" >/dev/null 2>&1 && apt-get purge -y -q "$p"; done
true

say "2/9 users and groups"
for g in psf-ssh psf-ops psf-sandbox psf-backup psf-sftp; do getent group "$g" >/dev/null || groupadd "$g"; done
# the website's service user: system account, no password, no shell, no SSH, no sudo
id "$APP_USER" >/dev/null 2>&1 || useradd --system --home-dir "/var/lib/$APP_USER" --create-home --shell /usr/sbin/nologin \
  --comment "PSF website (service)" "$APP_USER"
usermod -s /usr/sbin/nologin "$APP_USER"; passwd -l "$APP_USER" >/dev/null 2>&1 || true; chmod 750 "/var/lib/$APP_USER"
usermod -aG psf-ssh,psf-ops,psf-backup "$ADMIN"
id "$UPLOADER" >/dev/null 2>&1 || useradd -m -s /bin/bash -c "PSF uploader (limited)" "$UPLOADER"
usermod -aG psf-ssh,psf-ops,psf-backup "$UPLOADER"; passwd -l "$UPLOADER" >/dev/null
gpasswd -d "$UPLOADER" sudo >/dev/null 2>&1 || true
for old in psfuser runner; do  # the old server's accounts must never exist here
  if id "$old" >/dev/null 2>&1; then usermod -L -s /usr/sbin/nologin "$old"; gpasswd -d "$old" sudo >/dev/null 2>&1 || true; echo "$old locked"; fi
done
chmod 750 /home/*
# sudo (Ubuntu 26.04 uses sudo-rs, which knows fewer "Defaults"): each file is checked before it is installed
sudo_file(){ local f=$1 tmp; tmp=$(mktemp); cat > "$tmp"
  if visudo -cf "$tmp" >/dev/null 2>&1; then install -m 440 "$tmp" "/etc/sudoers.d/$f"; else echo "  sudoers $f not accepted by $(sudo -V | head -1): skipped"; fi
  rm -f "$tmp"; }
printf 'Defaults timestamp_timeout=5\n' | sudo_file 10-psf
sudo -V 2>/dev/null | head -1 | grep -qi 'sudo-rs' || printf 'Defaults timestamp_timeout=5\nDefaults logfile="/var/log/sudo.log"\nDefaults use_pty\n' | sudo_file 10-psf
# uploader: only the psf command (psf itself decides what uploader may do, and records every call)
printf '%s ALL=(root) NOPASSWD: /usr/local/sbin/psf, /usr/local/sbin/psf *\n' "$UPLOADER" | sudo_file 40-psf-uploader
visudo -c >/dev/null 2>&1 || { echo "sudoers check failed: removing the PSF files"; rm -f /etc/sudoers.d/10-psf /etc/sudoers.d/40-psf-uploader; }
[ -n "$(passwd -S "$ADMIN" | awk '$2=="P"')" ] || echo "${R}Set a sudo password for $ADMIN now: sudo passwd $ADMIN (keep it in the password manager)${N}"

say "3/9 SSH (port $SSH_PORT, keys only)"
install -d /etc/ssh/sshd_config.d
cat > /etc/ssh/sshd_config.d/00-psf-hardening.conf <<EOF
# PSF (GUIDE-024). Match blocks stay at the end.
Port $SSH_PORT
AddressFamily inet
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
PermitEmptyPasswords no
AllowGroups psf-ssh psf-sandbox psf-sftp
MaxAuthTries 3
MaxSessions 4
LoginGraceTime 20
MaxStartups 10:30:60
ClientAliveInterval 300
ClientAliveCountMax 2
X11Forwarding no
AllowAgentForwarding no
AllowTcpForwarding no
PermitTunnel no
PrintLastLog yes
KexAlgorithms sntrup761x25519-sha512@openssh.com,curve25519-sha256,curve25519-sha256@libssh.org
Ciphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com,aes128-gcm@openssh.com
MACs hmac-sha2-512-etm@openssh.com,hmac-sha2-256-etm@openssh.com
HostKeyAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256
Match Group psf-ssh
    AllowTcpForwarding local
Match Group psf-sftp
    ForceCommand internal-sftp
    ChrootDirectory /srv/psf/backups/child-sites/%u
    AllowTcpForwarding no
EOF
rm -f /etc/ssh/sshd_config.d/50-cloud-init.conf.disabled
for f in $(grep -l '^PasswordAuthentication yes' /etc/ssh/sshd_config.d/*.conf 2>/dev/null || true); do  # e.g. 50-cloud-init.conf
  case "$f" in *00-psf*) ;; *) sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' "$f" ;; esac
done
sshd -t || die "sshd rejected the configuration: nothing restarted"
# GUIDE-028B: never restart SSH with a rule that would lock the admins into SFTP or a chroot (it happened once)
for u in "$ADMIN" "$UPLOADER"; do
  eff=$(sshd -T -C "user=$u,host=check,addr=10.10.0.1" 2>/dev/null | grep -Ei '^(forcecommand|chrootdirectory) ' | grep -vi ' none$' || true)
  [ -z "$eff" ] || die "sshd would limit $u ($eff): nothing restarted, your access is unchanged"
done
systemctl disable --now ssh.socket >/dev/null 2>&1 || true   # Ubuntu 24.04 socket activation ignores Port
systemctl enable ssh.service >/dev/null 2>&1; systemctl restart ssh.service
sleep 1; ss -Htln | grep -q ":$SSH_PORT " || die "sshd is not listening on $SSH_PORT"

say "4/9 firewall"
ufw --force reset >/dev/null
ufw default deny incoming >/dev/null; ufw default allow outgoing >/dev/null
for net in $SSH_ALLOW_FROM; do ufw limit from "$net" to any port "$SSH_PORT" proto tcp comment 'SSH (private networks)' >/dev/null; done
ufw allow 80/tcp comment 'HTTP (redirect + certificates)' >/dev/null
ufw allow 443/tcp comment 'HTTPS' >/dev/null
ufw logging low >/dev/null
ufw --force enable >/dev/null

say "5/9 fail2ban"
cat > /etc/fail2ban/jail.d/psf.conf <<EOF
[DEFAULT]
banaction = ufw
bantime = 1h
bantime.increment = true
bantime.maxtime = 1w
findtime = 10m
maxretry = 5
ignoreip = 127.0.0.1/8 ::1

[sshd]
enabled = true
port = $SSH_PORT
backend = systemd
maxretry = 3

[recidive]
enabled = true
bantime = 1w
findtime = 1d

[nginx-botsearch]
enabled = true
port = http,https
logpath = /var/log/nginx/*access.log

[nginx-bad-request]
enabled = true
port = http,https
logpath = /var/log/nginx/*access.log
maxretry = 10

[nginx-limit-req]
enabled = true
port = http,https
logpath = /var/log/nginx/*error.log
maxretry = 20
EOF
install -d /var/log/nginx; touch /var/log/nginx/access.log /var/log/nginx/error.log /var/log/fail2ban.log
if ! fail2ban-client -t >/dev/null 2>&1; then   # a filter this fail2ban version lacks: keep the SSH jails only
  echo "  fail2ban: web jails not accepted by $(fail2ban-client --version 2>/dev/null | head -1); SSH jails only"
  sed -i '/^\[nginx-/,$d' /etc/fail2ban/jail.d/psf.conf
fi
systemctl enable fail2ban >/dev/null; systemctl restart fail2ban || { echo "  fail2ban did not start (see: journalctl -u fail2ban): continuing"; true; }

say "6/9 automatic security updates"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF
cat > /etc/apt/apt.conf.d/52psf-unattended <<'EOF'
Unattended-Upgrade::Allowed-Origins { "${distro_id}:${distro_codename}-security"; "${distro_id}ESMApps:${distro_codename}-apps-security"; "${distro_id}ESM:${distro_codename}-infra-security"; };
Unattended-Upgrade::Remove-Unused-Dependencies "true";
Unattended-Upgrade::Automatic-Reboot "false";
EOF
systemctl enable --now unattended-upgrades >/dev/null

say "7/9 kernel and memory"
cat > /etc/sysctl.d/90-psf-hardening.conf <<'EOF'
net.ipv4.tcp_syncookies = 1
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.default.rp_filter = 1
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.default.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.all.accept_source_route = 0
net.ipv4.conf.all.log_martians = 1
net.ipv4.icmp_echo_ignore_broadcasts = 1
net.ipv6.conf.all.accept_redirects = 0
kernel.kptr_restrict = 2
kernel.dmesg_restrict = 1
kernel.yama.ptrace_scope = 1
kernel.unprivileged_bpf_disabled = 1
fs.protected_symlinks = 1
fs.protected_hardlinks = 1
fs.protected_fifos = 2
fs.protected_regular = 2
fs.suid_dumpable = 0
vm.swappiness = 10
EOF
sysctl -q --system || true
grep -q ' /dev/shm ' /etc/fstab || echo 'tmpfs /dev/shm tmpfs defaults,nodev,nosuid,noexec 0 0' >> /etc/fstab
mount -o remount,nodev,nosuid,noexec /dev/shm || true
printf '* hard core 0\n' > /etc/security/limits.d/90-psf-nocore.conf
if ! swapon --show | grep -q .; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap -q /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

say "8/9 audit and logs"
cat > /etc/audit/rules.d/psf.rules <<'EOF'
-w /etc/passwd -p wa -k identity
-w /etc/group -p wa -k identity
-w /etc/shadow -p wa -k identity
-w /etc/sudoers -p wa -k sudo
-w /etc/sudoers.d/ -p wa -k sudo
-w /etc/ssh/ -p wa -k sshd
-w /etc/crontab -p wa -k cron
-w /etc/cron.d/ -p wa -k cron
-w /var/spool/cron/ -p wa -k cron
-w /etc/systemd/system/ -p wa -k systemd
-w /etc/nginx/ -p wa -k nginx
-w /opt/apps/psf-site/api/.env -p rwa -k app_secrets
-a always,exit -F arch=b64 -S execve -F euid=0 -F auid>=1000 -F auid!=unset -k admin_exec
-w /etc/psf/ -p wa -k psf_config
EOF
# every command uploader runs (with or without temporary rights): sudo psf audit uploader
echo "-a always,exit -F arch=b64 -S execve -F auid=$(id -u "$UPLOADER") -k psf_uploader" >> /etc/audit/rules.d/psf.rules
augenrules --load >/dev/null 2>&1 || true
systemctl enable --now auditd >/dev/null
install -d /etc/systemd/journald.conf.d /var/log/journal
printf '[Journal]\nStorage=persistent\nSystemMaxUse=1G\n' > /etc/systemd/journald.conf.d/psf.conf
systemctl restart systemd-journald
cat > /etc/update-motd.d/99-psf <<'EOF'
#!/bin/sh
# PSF: services that are down and the paid-SSL reminder, at every login
if [ -x /usr/local/sbin/psf ]; then /usr/local/sbin/psf motd 2>/dev/null; else
  echo; echo "=== PSF server $(hostname) === $(date '+%Y-%m-%d %H:%M')"; echo "Authorised use only: every command is recorded."; fi
EOF
chmod +x /etc/update-motd.d/99-psf

say "9/9 folders"
install -d -m 755 /srv/psf
install -d -m 750 -o root -g psf-ops /srv/psf/admin                 # admins' documents (psfadmin, uploader read)
install -d -m 2770 -o root -g psf-ops /srv/psf/drop                 # files uploader brings (then psfadmin moves them)
install -d -m 750 -o root -g psf-backup /srv/psf/backups /srv/psf/backups/server /srv/psf/backups/manual
install -d -m 755 -o root -g root /srv/psf/backups/child-sites     # chroot base: must be root-owned
install -d -m 751 -o root -g psf-sandbox /srv/psf/sandbox
install -d -m 750 -o root -g root /srv/psf/containers               # later: Docker/Podman data, one folder per app
install -d -m 755 -o "$APP_USER" -g "$APP_USER" /opt/apps /var/lib/psf /var/lib/psf/maint
install -d -m 750 /etc/psf /etc/psf/grants /var/log/psf
ln -sfn /opt/apps/psf-site /srv/psf/site
cat > /srv/psf/README.txt <<'EOF'
PSF server folders (sudo psf help: every command)
/srv/psf/site  ->  /opt/apps/psf-site  the website (psf.org.rw + accounts), from GitHub main (sudo psf deploy)
/srv/psf/backups/server/      nightly + manual database and uploads backups (sudo psf backup list)
/srv/psf/backups/child-sites/ one folder per external site (e.g. bk-epr); each uploads by SFTP only into its own folder
/srv/psf/sandbox/<name>/      intern sandboxes: own user, database, port, CPU/memory limits (sudo psf sandbox list)
/srv/psf/drop/                files uploader brings to the server (group psf-ops)
/srv/psf/admin/               admins' documents
/srv/psf/containers/          reserved for Docker/Podman apps later (one folder per app)
/var/www/psf-sites/<folder>    "coming soon" pages (psf-booking, psf-members, ai-engine) → psf.org.rw; apps later in /opt/apps/<folder>
/etc/psf/                     psf settings: go-live date, certificate mode, temporary access (grants/)
/var/log/psf/                 deploy.log, actions.log (every psf call)
EOF
echo
check
echo
echo "${G}Done.${N} Test from the LAPTOP in a NEW terminal before closing this one:  ssh psf-base 'hostname; sudo -n true || echo sudo-asks-password'"
