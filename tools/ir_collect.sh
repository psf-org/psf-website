#!/usr/bin/env bash
# Read-only incident evidence collection. Run as psfadmin: sudo bash ir_collect.sh
set -u
[ "$(id -u)" -eq 0 ] || { echo "Run with sudo"; exit 1; }
T=$(date +%F_%H%M);O=/root/ir-$T;mkdir -p "$O";chmod 700 "$O"
S="/home/psfuser/.local/share/.cache_u /home/psfuser/.local/share/.cache_ /home/psfuser/.local/share/.cache_op /var/tmp/.font-unix /home/psfuser/.tiktouk /tmp/.core-sync /tmp/.core-sync.log"
r(){ local n=$1;shift;{ echo "\$ $*";"$@";} >"$O/$n.txt" 2>&1; }
r 00-host bash -c 'date;hostname;uptime;uname -a'
r 01-users getent passwd
r 02-groups bash -c 'getent group sudo docker adm lxd;id psfuser;id psfadmin;id pakchoi'
r 03-sudoers bash -c 'ls -la /etc/sudoers.d;for f in /etc/sudoers.d/*;do echo "== $f";cat "$f";done'
r 04-cron bash -c 'for u in $(cut -d: -f1 /etc/passwd);do c=$(crontab -l -u "$u" 2>/dev/null)&&{ echo "== $u";echo "$c";};done;cat /etc/crontab;ls -la /etc/cron.d /var/spool/cron/crontabs'
r 05-procs ps auxfww
r 06-net ss -tunap
r 07-logins bash -c 'last -Fw|head -150;lastlog|grep -v Never'
r 08-ssh-keys bash -c 'for h in /root /home/*;do for f in "$h"/.ssh/authorized_keys*;do [ -f "$f" ]&&{ echo "== $f";stat -c "%y %U" "$f";cat "$f";};done;done'
r 09-services bash -c 'systemctl list-units --type=service --state=running --no-pager;systemctl list-unit-files --state=enabled --no-pager;ls -la /etc/systemd/system;ls -laR /home/*/.config/systemd 2>/dev/null'
r 10-docker bash -c 'command -v docker&&{ docker ps -a --no-trunc;docker images;}'
r 11-suspects bash -c "for p in $S;do echo \"== \$p\";ls -la \"\$p\";done;find /tmp /var/tmp /dev/shm /home -xdev -type f -perm -u+x -mtime -150 -printf '%TY-%Tm-%Td %TH:%TM %u %s %p\n' 2>/dev/null|sort"
r 12-hashes bash -c "find $S -xdev -type f -exec sha256sum {} + 2>/dev/null"
r 13-auth bash -c 'zgrep -hE "Accepted|Failed password|useradd|usermod|sudo:" /var/log/auth.log*|tail -500'
r 14-nginx-post bash -c 'zgrep -h "\"POST " /var/log/nginx/access.log* /var/log/nginx/*-access.log* 2>/dev/null|grep -v "/api/v1/"|tail -400'
r 15-pkg-verify bash -c 'dpkg --verify 2>&1|grep -v " c /etc/"|head -150'
r 16-app bash -c 'cd /opt/apps/psf-site&&sudo -u psfuser git status --short;sudo -u psfuser git log --oneline -20;stat api/.venv/bin/python;ls -la api/.venv/bin|head -20;ls -la'
r 17-psfuser bash -c 'ls -la /home/psfuser /home/psfuser/.ssh;ls -la /home/psfuser/.git-credentials /home/psfuser/.gitconfig;tail -300 /home/psfuser/.bash_history'
tar -C /root -czf "$O.tar.gz" "ir-$T"&&sha256sum "$O.tar.gz"|tee "$O.tar.gz.sha256";chmod 600 "$O.tar.gz" "$O.tar.gz.sha256"
echo "Saved $O.tar.gz"
