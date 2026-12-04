#!/usr/bin/env bash
# Keep psf.org.rw, www.psf.org.rw and accounts.psf.org.rw on a VALID free Let's Encrypt certificate (GUIDE-022:
# "Your connection is not private"), on any server: the current one behind the maintenance page or the new one.
# Run as psfadmin with sudo. It never touches the paid AOS certificate (ops/ssl/aos-cert.sh does that later).
#
#   sudo bash free-ssl.sh status   # what each name is served with now (issuer, days left, names covered) + certificates on disk
#   sudo bash free-ssl.sh fix      # point every PSF name at a valid Let's Encrypt certificate that covers it; renew/expand if
#                                  # none does; repair nginx lines that use an expired or wrong file; test, reload, verify
#   sudo bash free-ssl.sh renew    # renew now if due (certbot), with the nginx reload hook
#
# Copy it to the server if the repository isn't there yet:  scp -P 2223 ops/ssl/free-ssl.sh psfadmin@10.10.90.119:~/
set -euo pipefail
[ "$(id -u)" -eq 0 ] || [ -n "${ALLOW_NONROOT:-}" ] || { echo "run with sudo"; exit 1; }
LE=${LE_LIVE:-/etc/letsencrypt/live}
CLI_INI=${LE%/live}/cli.ini
MANAGED=${SSL_ROOT:-/etc/ssl/managed}/live
NGX=${NGX:-/etc/nginx}
WEBROOT=${WEBROOT:-/var/www/letsencrypt}
EMAIL=${CERT_EMAIL:-gadi@psf.org.rw}
NAMES=(psf.org.rw www.psf.org.rw accounts.psf.org.rw booking.psf.org.rw ai.psf.org.rw members.psf.org.rw)
NGINX_TEST=${NGINX_TEST:-nginx -t}
NGINX_RELOAD=${NGINX_RELOAD:-systemctl reload nginx}
G=$'\033[1;32m'; R=$'\033[1;31m'; Y=$'\033[1;33m'; N=$'\033[0m'

days_left(){ local end; end=$(openssl x509 -in "$1" -noout -enddate 2>/dev/null | cut -d= -f2) || return 1; echo $(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 )); }
covers(){ openssl x509 -in "$1" -noout -ext subjectAltName 2>/dev/null | tr ',' '\n' | sed 's/^ *DNS://' | grep -qxF "$2"; }
issuer(){ openssl x509 -in "$1" -noout -issuer 2>/dev/null | sed -E 's/.*CN ?= ?//'; }
keymatch(){ [ "$(openssl x509 -in "$1" -noout -pubkey 2>/dev/null | openssl pkey -pubin -outform DER 2>/dev/null | sha256sum)" = \
                "$(openssl pkey -in "$2" -pubout -outform DER 2>/dev/null | sha256sum)" ]; }

best_le_for(){ # best valid Let's Encrypt lineage dir covering name $1 (most days left), or nothing
  local d best="" bestdays=0 n
  for d in "$LE"/*/; do
    d=${d%/}; [ -f "$d/fullchain.pem" ] && [ -f "$d/privkey.pem" ] || continue
    covers "$d/fullchain.pem" "$1" || continue
    n=$(days_left "$d/fullchain.pem") || continue
    [ "$n" -gt "$bestdays" ] && { best=$d; bestdays=$n; }
  done
  [ -n "$best" ] && echo "$best"
}

served(){ # what nginx really answers for name $1 on this server
  echo | timeout 8 openssl s_client -connect 127.0.0.1:443 -servername "$1" 2>/dev/null | openssl x509 -noout -enddate -issuer 2>/dev/null \
    | awk -F= '/notAfter/{e=$2} /issuer/{i=$0} END{print e "|" i}'
}

cmd_status(){
  echo "== What visitors get now (asked locally with each name)"
  local n s end iss days
  for n in "${NAMES[@]}"; do
    s=$(served "$n"); end=${s%%|*}; iss=$(sed -E 's/.*CN ?= ?//' <<<"${s#*|}")
    if [ -z "$end" ]; then printf '  %-22s %sno TLS answer%s\n' "$n" "$R" "$N"; continue; fi
    days=$(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
    if [ "$days" -lt 0 ]; then printf '  %-22s %sEXPIRED %s days ago%s (%s)\n' "$n" "$R" "${days#-}" "$N" "$iss"
    else printf '  %-22s %s%3s days left%s (%s)\n' "$n" "$G" "$days" "$N" "$iss"; fi
  done
  echo "== Files nginx uses (enabled sites)"
  nginx -T 2>/dev/null | grep -oE 'ssl_certificate[[:space:]]+[^;]+' | awk '{print $2}' | sort -u | while read -r f; do
    [ -f "$f" ] || { printf '  %s%-70s missing%s\n' "$R" "$f" "$N"; continue; }
    printf '  %-70s %4s days  %s\n' "$f" "$(days_left "$f")" "$(issuer "$f")"
  done
  echo "== Let's Encrypt certificates on disk"
  local d
  for d in "$LE"/*/; do d=${d%/}; [ -f "$d/fullchain.pem" ] || continue
    printf '  %-40s %4s days  %s\n' "$d" "$(days_left "$d/fullchain.pem")" \
      "$(openssl x509 -in "$d/fullchain.pem" -noout -ext subjectAltName 2>/dev/null | tail -1 | sed 's/DNS://g; s/ //g')"
  done
}

expand_or_issue(){ # make sure ONE Let's Encrypt certificate covers all PSF names (keeps the other names of that lineage)
  local lineage names=("${NAMES[@]}") conf extra
  lineage=$(ls -1d "$LE"/*/ 2>/dev/null | head -1 | xargs -r basename)
  if [ -n "$lineage" ] && conf=/etc/letsencrypt/renewal/$lineage.conf && [ -f "$conf" ]; then
    extra=$(awk '/^\[\[webroot_map\]\]/{f=1;next} f && /=/{print $1}' "$conf")
    for e in $extra; do [[ " ${names[*]} " == *" $e "* ]] || names+=("$e"); done
  else lineage=psf.org.rw; fi
  install -d -m 755 "$WEBROOT/.well-known/acme-challenge"
  echo "Asking Let's Encrypt for: ${names[*]} (certificate name $lineage)"
  certbot certonly --webroot -w "$WEBROOT" --cert-name "$lineage" $(printf -- '-d %s ' "${names[@]}") \
    --expand --agree-tos -m "$EMAIL" -n --keep-until-expiring
}

paid_ok(){ # Step 16: the paid AOS certificate is in use and has 14+ days left → leave the sites on it
  local f=${SSL_ROOT:-/etc/ssl/managed}/aos/psf.org.rw/fullchain.pem end
  [ "$(cat "${MODE_FILE:-/etc/psf/ssl-mode}" 2>/dev/null)" = paid ] && [ -f "$f" ] || return 1
  end=$(openssl x509 -in "$f" -noout -enddate 2>/dev/null | cut -d= -f2) || return 1
  [ $(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 )) -ge 14 ]
}

cmd_fix(){
  local n le missing=0 stamp f sn
  stamp=$(date +%Y%m%d-%H%M%S)
  if paid_ok; then
    echo "${G}The paid AOS certificate is in use and valid: sites stay on it.${N} Making sure the free backup certificate exists:"
    for n in "${NAMES[@]}"; do le=$(best_le_for "$n" || true); [ -n "$le" ] && [ "$(days_left "$le/fullchain.pem")" -gt 7 ] || missing=1; done
    [ "$missing" = 1 ] && { expand_or_issue || echo "${Y}Let's Encrypt backup could not be renewed now (the paid certificate still works)${N}"; }
    [ -d "${CLI_INI%/*}" ] && { grep -q '^deploy-hook' "$CLI_INI" 2>/dev/null || echo 'deploy-hook = systemctl reload nginx' >> "$CLI_INI"; }
    return 0
  fi
  for n in "${NAMES[@]}"; do le=$(best_le_for "$n" || true); [ -n "$le" ] && [ "$(days_left "$le/fullchain.pem")" -gt 7 ] || missing=1; done
  if [ "$missing" = 1 ]; then
    echo "${Y}A name has no valid Let's Encrypt certificate (or it ends within 7 days): renewing/expanding${N}"
    expand_or_issue || { echo "${R}Let's Encrypt refused. Most often: port 80 not reaching this server, or DNS not pointing here.${N}"; exit 1; }
  fi
  cp -a "$NGX" "/root/nginx-before-free-ssl-$stamp"
  install -d -m 755 "$MANAGED"
  for n in "${NAMES[@]}"; do
    le=$(best_le_for "$n") || { echo "${R}still no certificate for $n${N}"; exit 1; }
    keymatch "$le/fullchain.pem" "$le/privkey.pem" || { echo "${R}$le: key does not match certificate${N}"; exit 1; }
    if [ -e "$MANAGED/$n" ] && [ ! -L "$MANAGED/$n" ]; then mv "$MANAGED/$n" "$MANAGED/$n.old-$stamp"; fi
    ln -sfn "$le" "$MANAGED/$n"
    echo "  $n → $le ($(days_left "$le/fullchain.pem") days, $(issuer "$le/fullchain.pem"))"
  done
  # nginx lines that point at an expired file or one that does not cover the server_name → the managed path
  for f in "$NGX"/sites-enabled/*; do
    [ -e "$f" ] || continue
    f=$(readlink -f "$f")
    python3 - "$f" "$MANAGED" "${NAMES[@]}" <<'PY'
import re, subprocess, sys, datetime
path, managed, names = sys.argv[1], sys.argv[2], sys.argv[3:]
src = open(path).read()
blocks = re.split(r"(?=\bserver\s*\{)", src)
changed = False
def ok(cert, name):
    try:
        end = subprocess.run(["openssl", "x509", "-in", cert, "-noout", "-enddate"], capture_output=True, text=True).stdout
        san = subprocess.run(["openssl", "x509", "-in", cert, "-noout", "-ext", "subjectAltName"], capture_output=True, text=True).stdout
    except OSError:
        return False
    if not end:
        return False
    exp = datetime.datetime.strptime(end.strip().split("=", 1)[1], "%b %d %H:%M:%S %Y %Z").replace(tzinfo=datetime.timezone.utc)
    return exp > datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=1) and f"DNS:{name}" in san.replace(" ", "")
for i, b in enumerate(blocks):
    m = re.search(r"server_name\s+([^;]+);", b)
    if not m or "ssl_certificate" not in b:
        continue
    first = [n for n in m.group(1).split() if n in names]
    if not first:
        continue
    name = first[0]
    cm = re.search(r"ssl_certificate\s+([^;]+);", b)
    if cm and ok(cm.group(1).strip(), name):
        continue
    b2 = re.sub(r"ssl_certificate\s+[^;]+;", f"ssl_certificate {managed}/{name}/fullchain.pem;", b)
    b2 = re.sub(r"ssl_certificate_key\s+[^;]+;", f"ssl_certificate_key {managed}/{name}/privkey.pem;", b2)
    if b2 != b:
        blocks[i] = b2
        changed = True
        print(f"  repaired {path}: {name} now uses {managed}/{name}")
if changed:
    open(path, "w").write("".join(blocks))
PY
  done
  if $NGINX_TEST; then $NGINX_RELOAD; else
    echo "${R}nginx refused the change: putting /etc/nginx back${N}"; rm -rf "$NGX" && cp -a "/root/nginx-before-free-ssl-$stamp" "$NGX"; exit 1; fi
  [ -d "${CLI_INI%/*}" ] && { grep -q '^deploy-hook' "$CLI_INI" 2>/dev/null || echo 'deploy-hook = systemctl reload nginx' >> "$CLI_INI"; }
  install -d -m 755 /etc/psf 2>/dev/null && echo free > "${MODE_FILE:-/etc/psf/ssl-mode}" 2>/dev/null || true
  sleep 1; echo; cmd_status | sed -n '1,4p'
  echo "${G}Done. Backup of the previous nginx: /root/nginx-before-free-ssl-$stamp${N}"
}

cmd_renew(){
  { grep -q '^deploy-hook' "$CLI_INI" 2>/dev/null || echo 'deploy-hook = systemctl reload nginx' >> "$CLI_INI"; }
  certbot renew --no-random-sleep-on-renew
  systemctl list-timers certbot.timer --no-pager 2>/dev/null | tail -n +1 | head -3 || true
}

case "${1:-status}" in
  status) cmd_status ;; fix) cmd_fix ;; renew) cmd_renew ;;
  *) sed -n 2,12p "$0"; exit 2 ;;
esac
