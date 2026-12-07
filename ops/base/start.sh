#!/usr/bin/env bash
# psf-base, the very first step on the bare VM AOS gave (Ubuntu 26.04, only "root" with a password).
#
#   [ROOT]      bash ~/psf-kit/base/start.sh          create psfadmin (your key + a sudo password) and uploader,
#                                                      SSH on 2223 (port 22 kept open until "finish"), firewall
#   [LAPTOP]    ssh psf-base                          must work (key, port 2223) BEFORE the next step
#   [PSFADMIN]  sudo bash ~/psf-kit/base/start.sh finish   lock root, close port 22, passwords off for SSH
#   [PSFADMIN]  sudo bash ~/psf-kit/base/start.sh check
#
# Root cannot be deleted on Linux (the system needs uid 0); "finish" makes it unusable instead: no password, no SSH.
# Everything after this is done by psfadmin with sudo (bootstrap.sh, then the "psf" command).
set -Eeuo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run as root (or with sudo)"; exit 1; }
KIT=$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)
ADMIN=psfadmin UPLOADER=uploader SSH_PORT=2223 HOST=psf-base
SSH_ALLOW_FROM=${SSH_ALLOW_FROM:-"10.0.0.0/8 172.16.0.0/12 192.168.0.0/16"}
G=$'\033[1;32m'; R=$'\033[1;31m'; Y=$'\033[1;33m'; N=$'\033[0m'
say(){ printf '\n%s== %s%s\n' "$G" "$*" "$N"; }
die(){ printf '%sERROR: %s%s\n' "$R" "$*" "$N" >&2; exit 1; }
trap 'printf "%sSTOPPED at line %s: %s. Fix it and run the same command again.%s\n" "$R" "$LINENO" "$BASH_COMMAND" "$N" >&2' ERR

ssh_reload(){
  sshd -t || die "sshd rejected the configuration (nothing restarted)"
  local eff; eff=$(sshd -T -C "user=$ADMIN,host=check,addr=10.10.0.1" 2>/dev/null | grep -Ei '^(forcecommand|chrootdirectory) ' | grep -vi ' none$' || true)
  [ -z "$eff" ] || die "sshd would limit $ADMIN ($eff): nothing restarted"
  # one SSH service, no socket activation: the port in the config is the port it listens on (no surprises)
  systemctl disable --now ssh.socket >/dev/null 2>&1 || true
  systemctl enable ssh.service >/dev/null 2>&1 || true
  systemctl restart ssh.service
  sleep 1
}

cmd_start(){
  local key="$KIT/psf_account.pub"
  [ -s "$key" ] || die "$key missing: build the kit on the laptop with  bash tools/server_kit.sh"
  grep -qE '^(ssh-ed25519|ecdsa-sha2-nistp256|ssh-rsa) ' "$key" || die "$key is not an SSH public key"
  say "1/6 facts (paste them to the chat if anything below looks odd)"
  echo "  system : $(. /etc/os-release; echo "$PRETTY_NAME")   kernel $(uname -r)"
  echo "  cpu/ram: $(nproc) CPU, $(free -h | awk '/Mem:/{print $2}') RAM   disk /: $(df -h / | awk 'NR==2{print $2" ("$4" free)"}')"
  echo "  address: $(ip -4 -br addr | awk '$1!="lo"{print $1" "$3}' | tr '\n' ' ')"
  echo "  sudo   : $(sudo -V 2>/dev/null | head -1)"
  echo "  users  : $(awk -F: '$3>=1000 && $3<65534{printf "%s ", $1}' /etc/passwd)(sudo group: $(getent group sudo | cut -d: -f4))"

  say "2/6 name, time zone, updates"
  hostnamectl set-hostname "$HOST"
  grep -q "127.0.1.1 $HOST" /etc/hosts || echo "127.0.1.1 $HOST" >> /etc/hosts
  timedatectl set-timezone Africa/Kigali
  export DEBIAN_FRONTEND=noninteractive
  printf 'DPkg::Lock::Timeout "600";\n' > /etc/apt/apt.conf.d/90psf-lock-wait   # wait (up to 10 min) for the automatic updates instead of failing
  apt-get update -q && apt-get -y -q full-upgrade
  apt-get install -y -q openssh-server ufw curl ca-certificates sudo acl
  echo "  ok: $(hostname), $(date '+%H:%M %Z')"

  say "3/6 groups and users"
  local g; for g in psf-ssh psf-ops psf-backup psf-sandbox psf-sftp; do getent group "$g" >/dev/null || groupadd "$g"; done
  if ! id "$ADMIN" >/dev/null 2>&1; then useradd -m -s /bin/bash -c "PSF administrator" "$ADMIN"; fi
  usermod -aG sudo,adm,psf-ssh,psf-ops,psf-backup "$ADMIN"
  install -d -m 700 -o "$ADMIN" -g "$ADMIN" "/home/$ADMIN/.ssh"
  install -m 600 -o "$ADMIN" -g "$ADMIN" "$key" "/home/$ADMIN/.ssh/authorized_keys"
  if ! passwd -S "$ADMIN" | awk '{exit !($2=="P")}'; then
    echo; echo "${Y}Choose the sudo password for $ADMIN (long; write it in the PSF password file, section 2).${N}"
    until passwd "$ADMIN"; do echo "try again"; done
  fi
  if ! id "$UPLOADER" >/dev/null 2>&1; then useradd -m -s /bin/bash -c "PSF uploader (limited)" "$UPLOADER"; fi
  usermod -aG psf-ssh,psf-ops,psf-backup "$UPLOADER"; passwd -l "$UPLOADER" >/dev/null
  chmod 750 "/home/$ADMIN" "/home/$UPLOADER"
  # copy the kit to psfadmin so the next steps run from there
  rm -rf "/home/$ADMIN/psf-kit"; cp -a "$KIT" "/home/$ADMIN/psf-kit"; chown -R "$ADMIN:$ADMIN" "/home/$ADMIN/psf-kit"
  echo "  $ADMIN: sudo, key $(ssh-keygen -lf "$KIT/psf_account.pub" | awk '{print $2, $3, $4, $5}') · $UPLOADER: no login yet (later: sudo psf uploader key <key.pub>)"

  say "4/6 SSH on $SSH_PORT (22 stays open until 'finish')"
  install -d /etc/ssh/sshd_config.d
  # AOS edited the main sshd_config by hand: its Port / root / password lines would add to or override ours.
  # Keep a copy, then turn those lines into comments (our file below decides).
  [ -f /root/sshd_config.from-aos ] || cp -p /etc/ssh/sshd_config /root/sshd_config.from-aos
  sed -i -E 's/^[[:space:]]*(Port|PermitRootLogin|PasswordAuthentication|KbdInteractiveAuthentication|ListenAddress)[[:space:]]/# psf-base (start.sh): &/' /etc/ssh/sshd_config
  grep -q '^Include /etc/ssh/sshd_config.d/\*.conf' /etc/ssh/sshd_config || sed -i '1i Include /etc/ssh/sshd_config.d/*.conf' /etc/ssh/sshd_config
  cat > /etc/ssh/sshd_config.d/00-psf-hardening.conf <<EOF
# psf-base, temporary (start.sh). "start.sh finish" and harden.sh replace this file.
Port 22
Port $SSH_PORT
PubkeyAuthentication yes
PermitRootLogin yes
PasswordAuthentication yes
EOF
  ssh_reload
  ss -Htln | grep -q ":$SSH_PORT " || die "sshd does not listen on $SSH_PORT"
  echo "  listening: $(ss -Htln | awk '{print $4}' | grep -E ':(22|'$SSH_PORT')$' | tr '\n' ' ')"

  say "5/6 firewall (SSH from private networks only, web open)"
  ufw --force reset >/dev/null
  ufw default deny incoming >/dev/null; ufw default allow outgoing >/dev/null
  local net; for net in $SSH_ALLOW_FROM; do
    ufw allow from "$net" to any port 22 proto tcp comment 'SSH temporary (start.sh)' >/dev/null
    ufw limit from "$net" to any port "$SSH_PORT" proto tcp comment 'SSH (private networks)' >/dev/null
  done
  ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
  ufw --force enable >/dev/null
  ufw status | sed 's/^/  /'

  say "6/6 next"
  cat <<EOF
  ${G}Keep this root window open.${N} On the LAPTOP, in a NEW terminal:
      ssh-keygen -R 10.10.90.119 ; ssh-keygen -R "[10.10.90.119]:2223"
      ssh psf-base                       (asks for your KEY passphrase, not a password)
      sudo -v                            (asks the $ADMIN password you just chose)
  Both work? Then, still in psf-base:
      sudo bash ~/psf-kit/base/start.sh finish
EOF
}

cmd_finish(){
  [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" = "$ADMIN" ] || die "run this as $ADMIN (logged in with: ssh psf-base), not as root"
  [ -s "/home/$ADMIN/.ssh/authorized_keys" ] || die "no key for $ADMIN"
  who | grep -q "^$ADMIN " || echo "${Y}note: $ADMIN is not shown as logged in; continuing because you ran this with sudo as $ADMIN${N}"
  say "1/3 SSH: port $SSH_PORT only, keys only, no root"
  cat > /etc/ssh/sshd_config.d/00-psf-hardening.conf <<EOF
# psf-base (start.sh finish). harden.sh later adds ciphers, Match blocks and limits.
Port $SSH_PORT
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
AllowGroups psf-ssh psf-sandbox psf-sftp
MaxAuthTries 3
LoginGraceTime 20
X11Forwarding no
EOF
  local f
  for f in $(grep -l '^PasswordAuthentication yes' /etc/ssh/sshd_config.d/*.conf 2>/dev/null || true); do  # e.g. 50-cloud-init.conf
    case "$f" in *00-psf*) ;; *) sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' "$f" ;; esac
  done
  ssh_reload
  ss -Htln | grep -q ":$SSH_PORT " || die "sshd does not listen on $SSH_PORT"
  local eff; eff=$(sshd -T 2>/dev/null)
  echo "$eff" | grep -qx 'permitrootlogin no' || die "sshd still allows root ($(grep -rn PermitRootLogin /etc/ssh/sshd_config /etc/ssh/sshd_config.d/ | grep -v '^.*:#' | head -3)). Nothing locked; fix that line and run finish again."
  echo "$eff" | grep -qx 'passwordauthentication no' || die "sshd still allows passwords: check /etc/ssh/sshd_config.d/*.conf. Nothing locked."
  [ "$(echo "$eff" | awk '$1=="port"' | wc -l)" = 1 ] || die "sshd listens on more than port $SSH_PORT: $(echo "$eff" | awk '$1=="port"{print $2}' | tr '\n' ' ')"
  echo "  sshd: port $SSH_PORT only, root no, passwords no"
  say "2/3 root: no SSH, console only (emergency); other admin accounts locked"
  # GUIDE-028B lesson: never lock root completely. SSH refuses root (above); the VMware console still accepts it,
  # so a broken SSH setting can be fixed from the console without recovery mode.
  if [ "$(passwd -S root | awk '{print $2}')" = P ]; then
    echo "  root already has a console password (keep it in the password manager)"
  else
    echo "  Choose an EMERGENCY root password (console only; SSH never accepts root). Password manager, section 2."
    until passwd root; do echo "  try again"; done
  fi
  rm -f /root/.ssh/authorized_keys
  local u
  for u in $(getent group sudo | cut -d: -f4 | tr ',' ' '); do       # e.g. "user", made by the AOS installer
    [ "$u" = "$ADMIN" ] && continue
    gpasswd -d "$u" sudo >/dev/null; usermod -L -e 1 "$u"; pkill -KILL -u "$u" 2>/dev/null || true
    echo "  $u: removed from sudo and locked (not deleted: AOS created it). Delete later if AOS agrees: sudo userdel -r $u"
  done
  say "3/3 firewall: port 22 closed"
  while ufw status numbered | grep -q ' 22/tcp '; do
    ufw --force delete "$(ufw status numbered | awk -F'[][]' '/ 22\/tcp /{print $2; exit}')" >/dev/null
  done
  cmd_check
  echo; echo "${G}Done.${N} From now on: ssh psf-base, then sudo. Next: sudo bash ~/psf-kit/server/bootstrap.sh all ~/psf-data-*.tgz"
}

cmd_check(){
  echo "  host     : $(hostname)  ($(. /etc/os-release; echo "$PRETTY_NAME"))"
  echo "  ssh      : $(sshd -T 2>/dev/null | grep -E '^(port|permitrootlogin|passwordauthentication) ' | tr '\n' ' ')"
  echo "  root     : $(passwd -S root | awk '{print ($2=="L") ? "locked (no console fallback: sudo passwd root)" : "console password set, no SSH"}')"
  echo "  $ADMIN : $(id -nG $ADMIN)"
  echo "  sudo     : $(getent group sudo | cut -d: -f4)  (only $ADMIN expected after finish)"
  echo "  listening: $(ss -Htln | awk '{print $4}' | grep -vE '^(127\.|\[::1\]|::1)' | tr '\n' ' ')"
  echo "  $UPLOADER : $(id -nG $UPLOADER 2>/dev/null)  key: $([ -s /home/$UPLOADER/.ssh/authorized_keys ] && echo yes || echo 'none yet')"
  echo "  firewall : $(ufw status | head -1)"
}

case "${1:-start}" in start) cmd_start ;; finish) cmd_finish ;; check) cmd_check ;; *) sed -n 2,11p "$0"; exit 2 ;; esac
