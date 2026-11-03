#!/usr/bin/env bash
# Read-only site-down triage. Run on VPS as psfadmin: bash tools/p0_triage.sh | tee ~/p0_triage_$(date +%F_%H%M).txt
set -u
D="psf.org.rw www.psf.org.rw accounts.psf.org.rw booking.psf.org.rw book.psf.org.rw members.psf.org.rw api.psf.org.rw expo.psf.org.rw"
h(){ printf '\n== %s ==\n' "$1"; }
h "DNS (public resolvers)"
for d in $D;do printf '%-24s cf=%-16s g=%s\n' "$d" "$(dig +short A "$d" @1.1.1.1|tail -1)" "$(dig +short A "$d" @8.8.8.8|tail -1)";done
h "VPS interfaces";ip -4 -o addr show|awk '{print $2,$4}'
h "Public egress IP";curl -s -m5 https://ifconfig.me||echo n/a;echo
h "Local upstreams"
for p in 8000/api/v1/health 8000/api/v1/health/db 3000/login 3001/;do printf '%-24s %s\n' "$p" "$(curl -s -o /dev/null -m8 -w '%{http_code} %{time_total}s' "http://127.0.0.1:$p")";done
h "Through nginx on this box (bypasses DNS)"
for d in psf.org.rw accounts.psf.org.rw;do printf '%-24s %s\n' "$d" "$(curl -sk -o /dev/null -m8 -w '%{http_code}' --resolve "$d:443:127.0.0.1" "https://$d/")";done
h "Login pipeline (wrong password on purpose, expect 401)"
for b in http://127.0.0.1:8000 http://127.0.0.1:3000;do printf '%-24s %s\n' "$b" "$(curl -s -o /dev/null -m8 -w '%{http_code}' -X POST "$b/api/v1/auth/login" -H 'Content-Type: application/json' -d '{"email":"smoke@psf.org.rw","password":"x"}')";done
h "nginx";sudo nginx -t 2>&1|tail -2;systemctl is-active nginx
h "Listeners";sudo ss -ltnp|grep -E ':(80|443|3000|3001|8000|5432|6379)\b'
h "UFW";sudo ufw status|head -20
h "Certificates referenced by nginx"
for f in $(sudo grep -RhoE 'ssl_certificate[[:space:]]+[^;]+' /etc/nginx/sites-enabled /etc/nginx/snippets 2>/dev/null|awk '{print $2}'|sort -u);do echo "-- $f";sudo openssl x509 -noout -subject -enddate -ext subjectAltName -in "$f" 2>&1|head -6;done
h "PM2 (psfuser)"
sudo -u psfuser -H bash -lc 'pm2 jlist' 2>/dev/null|python3 -c "import sys,json
for p in json.load(sys.stdin):e=p['pm2_env'];print(f\"{p['name']:22}{e['status']:10}restarts={e['restart_time']}\")"
h "Deployed commit";sudo -u psfuser -H bash -lc 'cd /opt/apps/psf-site && git log -1 --oneline && git status --short|head -10'
h "Last API errors";sudo -u psfuser -H bash -lc 'pm2 logs psf-api --lines 60 --nostream --err' 2>/dev/null|tail -40
h "Last web-apex errors";sudo -u psfuser -H bash -lc 'pm2 logs psf-web --lines 40 --nostream --err' 2>/dev/null|tail -25
