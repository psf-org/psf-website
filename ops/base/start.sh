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

  say "2/6 name, time zone, updates"
  hostnamectl set-hostname "$HOST"
  grep -q "127.0.1.1 $HOST" /etc/hosts || echo "127.0.1.1 $HOST" >> /etc/hosts
  timedatectl set-timezone Africa/Kigali
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q && apt-get -y -q full-upgrade
  apt-get install -y -q openssh-server ufw curl ca-certificates sudo acl
  echo "  ok: $(hostname), $(date '+%H:%M %Z')"

  say "3/6 groups and users"
  local g; for g in psf-ssh psf-ops psf-backup psf-sandbox; do getent group "$g" >/dev/null || groupadd "$g"; done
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
  echo "  $ADMIN: sudo, key from psf_account.pub · $UPLOADER: no login yet (later: sudo psf uploader key <key.pub>)"

  say "4/6 SSH on $SSH_PORT (22 stays open until 'finish')"
  install -d /etc/ssh/sshd_config.d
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
AllowGroups psf-ssh psf-sandbox psf-backup
MaxAuthTries 3
LoginGraceTime 20
X11Forwarding no
EOF
  grep -l 'PasswordAuthentication yes' /etc/ssh/sshd_config.d/*.conf 2>/dev/null | grep -v 00-psf | xargs -r sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/'
  ssh_reload
  ss -Htln | grep -q ":$SSH_PORT " || die "sshd does not listen on $SSH_PORT"
  say "2/3 root: password removed, no SSH"
  passwd -l root >/dev/null
  rm -f /root/.ssh/authorized_keys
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
  echo "  root     : $(passwd -S root | awk '{print ($2=="L") ? "locked" : "HAS A PASSWORD"}')"
  echo "  $ADMIN : $(id -nG $ADMIN)"
  echo "  $UPLOADER : $(id -nG $UPLOADER 2>/dev/null)  key: $([ -s /home/$UPLOADER/.ssh/authorized_keys ] && echo yes || echo 'none yet')"
  echo "  firewall : $(ufw status | head -1)"
}

case "${1:-start}" in start) cmd_start ;; finish) cmd_finish ;; check) cmd_check ;; *) sed -n 2,11p "$0"; exit 2 ;; esac
