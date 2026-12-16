#!/usr/bin/env bash
# Non-regression smoke test. Usage: bash tools/smoke.sh [local|prod|server]
#   local  = the laptop dev servers · prod = the public addresses · server = on psf-base, through its own nginx
#   (the real names, answered by 127.0.0.1: does not depend on office DNS or the NAT)
set -u
M=${1:-prod}
X=()
H=$(cat /etc/psf/canonical-host 2>/dev/null || echo psf.org.rw)   # GUIDE-031: main address (sudo psf www on|off)
if [ "$M" = local ];then A=http://127.0.0.1:8000;W=http://127.0.0.1:3000;P=http://127.0.0.1:3001;else A=https://$H;W=https://accounts.psf.org.rw;P=https://$H;fi
[ "$M" = server ] && X=(-k --resolve psf.org.rw:443:127.0.0.1 --resolve www.psf.org.rw:443:127.0.0.1 --resolve accounts.psf.org.rw:443:127.0.0.1)
if [ "$M" != local ] && [ -f /var/lib/psf/maintenance.on ]; then   # GUIDE-029: maintenance page on → test the apps behind it
  echo "(maintenance page is on: testing the apps directly on 127.0.0.1)"
  A=http://127.0.0.1:8000;W=http://127.0.0.1:3000;P=http://127.0.0.1:3001;X=()
fi
pass=0;fail=0
ok(){ printf '  \033[32mOK\033[0m   %s\n' "$1";pass=$((pass+1)); }
ko(){ printf '  \033[31mFAIL\033[0m %s  (%s)\n' "$1" "$2";fail=$((fail+1)); }
code(){ curl -s "${X[@]}" -o /dev/null -m 15 -w '%{http_code}' "$@"; }
st(){ local n=$1 w=$2 c;shift 2;c=$(code "$@");[[ " $w " == *" $c "* ]]&&ok "$n [$c]"||ko "$n" "got $c want $w"; }
js(){ local b;b=$(curl -s "${X[@]}" -m 15 "$2");echo "$b"|python3 -c "import sys,json;d=json.load(sys.stdin);$3" 2>/dev/null&&ok "$1"||ko "$1" "$(echo "$b"|head -c 120)"; }
echo "== API =="
st health 200 "$A/api/v1/health"
st health-db 200 "$A/api/v1/health/db"
js posts "$A/api/v1/public/posts?limit=3" 'assert d["total"]>=1'
js events-shape "$A/api/v1/public/events?status=all&limit=5" 'assert "items" in d'
js partners "$A/api/v1/public/partners" 'assert d["total"]>=1'
js banners "$A/api/v1/public/banners" 'assert "items" in d'
js leadership "$A/api/v1/public/leadership" 'assert isinstance(d,dict)'
js newsletters "$A/api/v1/public/newsletters" 'assert "items" in d'
js trade-missions "$A/api/v1/public/trade-missions" 'assert isinstance(d,list)'
js connect-sectors "$A/api/v1/public/connect/sectors" 'assert isinstance(d,list)'
st announcement "200 204" "$A/api/v1/public/announcements/active"
st login-wrong-pw 401 -X POST "$A/api/v1/auth/login" -H 'Content-Type: application/json' -d '{"email":"smoke@psf.org.rw","password":"x"}'
st me-no-token 401 "$A/api/v1/auth/me"
st staff-no-token 401 "$A/api/v1/staff"
echo "== Public pages =="
for p in / /publications /events /leadership /leadership/psf-management /leadership/psf-board /newsletters /trade-missions /connect /contact /feedback;do st "page $p" 200 "$P$p";done
echo "== Admin =="
st login-page 200 "$W/login"
st dashboard-guard "307 308" "$W/dashboard"
echo "== $pass ok, $fail failed =="
[ "$fail" -eq 0 ]
