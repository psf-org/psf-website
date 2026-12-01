#!/usr/bin/env bash
# Why does psf.org.rw open on mobile data but not on the PSF office Wi-Fi?  Run this on a laptop, ONCE on the office
# Wi-Fi and ONCE on another network (phone hotspot), and compare. It changes nothing.
#   bash ops/ssl/site-check.sh                       # psf.org.rw, www.psf.org.rw, accounts.psf.org.rw
#   bash ops/ssl/site-check.sh psf.org.rw            # one name
#   bash ops/ssl/site-check.sh --server 10.10.90.119 # also test the server's internal address directly
# Linux or macOS; uses dig or getent, curl and openssl (all present on EndeavourOS/Ubuntu).
# The usual causes, which the summary at the end points to:
#   1. Office DNS answers with a different (old or internal) address than the internet does  → split DNS out of date
#   2. Office DNS gives the public address, but the firewall cannot loop back to its own public IP → NAT hairpin
#   3. The name has an IPv6 (AAAA) address and IPv6 is broken on the office network
#   4. The server does not send the intermediate certificate (some phones/PCs then refuse the site)
#   5. The office firewall inspects HTTPS and replaces the certificate (issuer is the firewall, not Let's Encrypt/DigiCert)
set -uo pipefail
NAMES=(); SERVER=""
while [ $# -gt 0 ]; do case "$1" in --server) SERVER=${2:?}; shift ;; -h|--help) sed -n 2,14p "$0"; exit 0 ;; *) NAMES+=("$1") ;; esac; shift; done
[ ${#NAMES[@]} -gt 0 ] || NAMES=(psf.org.rw www.psf.org.rw accounts.psf.org.rw)
G=$'\033[32m'; R=$'\033[31m'; Y=$'\033[33m'; B=$'\033[1m'; N=$'\033[0m'
ok(){ printf '  %sOK%s    %s\n' "$G" "$N" "$*"; }
bad(){ printf '  %sFAIL%s  %s\n' "$R" "$N" "$*"; FINDINGS+=("$*"); }
warn(){ printf '  %sNOTE%s  %s\n' "$Y" "$N" "$*"; }
FINDINGS=()

resolve(){ # resolve NAME TYPE [SERVER] → addresses, one per line
  local n=$1 t=$2 s=${3:-}
  if command -v dig >/dev/null; then dig +short +time=3 +tries=1 ${s:+@$s} "$n" "$t" | grep -E '^[0-9a-f:.]+$'
  elif [ -z "$s" ]; then getent ahosts "$n" | awk -v t="$t" '(t=="A" && $1 ~ /\./) || (t=="AAAA" && $1 ~ /:/) {print $1}' | sort -u
  else nslookup -type="$t" "$n" "$s" 2>/dev/null | awk '/^Address: /{print $2}'; fi
}

printf '%sNetwork%s: %s   (local address %s)\n' "$B" "$N" "$(iwgetid -r 2>/dev/null || networksetup -getairportnetwork en0 2>/dev/null | sed 's/.*: //' || echo '?')" \
  "$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}')"
PUBLIC=$(curl -s -m 6 https://api.ipify.org || true); echo "Public address of this network: ${PUBLIC:-unknown}"

for n in "${NAMES[@]}"; do
  printf '\n%s== %s%s\n' "$B" "$n" "$N"
  LOCAL4=$(resolve "$n" A | sort -u | tr '\n' ' '); PUB4=$(resolve "$n" A 1.1.1.1 | sort -u | tr '\n' ' ')
  LOCAL6=$(resolve "$n" AAAA | sort -u | tr '\n' ' ')
  echo "  this network's DNS : ${LOCAL4:-none}${LOCAL6:+ / IPv6 $LOCAL6}"
  echo "  internet DNS (1.1.1.1): ${PUB4:-not reachable from here}"
  if [ -z "$LOCAL4" ]; then bad "$n: this network's DNS has no address for it (DNS blocked or record missing)"; continue; fi
  if [ -n "$PUB4" ] && [ "$LOCAL4" != "$PUB4" ]; then
    bad "$n: this network's DNS says $LOCAL4 but the internet says $PUB4 → internal DNS record is different (old server?)"
  else ok "DNS answers match"; fi

  IP=${LOCAL4%% *}
  if curl -s --noproxy '*' -o /dev/null -m 8 --connect-timeout 6 "http://$n/" ; then ok "port 80 reachable ($IP)"; else bad "$n: cannot connect to $IP on port 80"; fi
  CODE=$(curl -sk --noproxy '*' -o /dev/null -m 12 --connect-timeout 6 -4 -w '%{http_code}' "https://$n/" || true)
  if [ "${CODE:-000}" = 000 ]; then
    bad "$n: HTTPS over IPv4 to $IP does not connect"
    [ -n "$PUBLIC" ] && [ "$IP" = "$PUB4" ] && warn "you are probably inside the same network as the server: the firewall must allow 'NAT hairpin/loopback', or the office DNS must answer with the server's internal address"
  else ok "HTTPS over IPv4 answers HTTP $CODE"; fi
  if [ -n "$LOCAL6" ]; then
    C6=$(curl -sk --noproxy '*' -o /dev/null -m 10 --connect-timeout 5 -6 -w '%{http_code}' "https://$n/" || true)
    [ "${C6:-000}" = 000 ] && bad "$n: has an IPv6 address ($LOCAL6) that does not work from here → browsers may hang; remove the AAAA record or fix IPv6" || ok "HTTPS over IPv6 answers $C6"
  fi

  CHAIN=$(echo | timeout 10 openssl s_client -connect "$IP:443" -servername "$n" -showcerts 2>/dev/null)
  if [ -z "$CHAIN" ]; then bad "$n: no TLS handshake on $IP:443"; continue; fi
  CERTS=$(grep -c 'BEGIN CERTIFICATE' <<<"$CHAIN")
  ISSUER=$(openssl x509 -noout -issuer 2>/dev/null <<<"$CHAIN" | sed -E 's/.*CN ?= ?//')
  END=$(openssl x509 -noout -enddate 2>/dev/null <<<"$CHAIN" | cut -d= -f2)
  SAN=$(openssl x509 -noout -ext subjectAltName 2>/dev/null <<<"$CHAIN" | tail -n +2 | tr -d ' ')
  VERIFY=$(grep -m1 'Verify return code' <<<"$CHAIN" | sed 's/^ *//')
  echo "  certificate: issuer $ISSUER · expires $END · $CERTS certificate(s) sent"
  case ",$SAN," in *",DNS:$n,"*|*",DNS:*.${n#*.},"*) ok "certificate covers $n" ;; *) bad "$n: certificate does not cover this name ($SAN)" ;; esac
  [ "$CERTS" -ge 2 ] && ok "intermediate certificate is sent" || bad "$n: server sends only its own certificate (no intermediate) → fix fullchain.pem on the server"
  case "$VERIFY" in *"(ok)"*) ok "chain verifies ($VERIFY)" ;; *) bad "$n: $VERIFY" ;; esac
  case "$ISSUER" in *"Let's Encrypt"*|R1[0-9]|E[0-9]*|*RapidSSL*|*DigiCert*|*GeoTrust*) ;; *) warn "issuer '$ISSUER' is not Let's Encrypt or DigiCert: the office firewall may be inspecting HTTPS" ;; esac
  if [ -n "$SERVER" ]; then
    CI=$(curl -sk --noproxy '*' -o /dev/null -m 8 --resolve "$n:443:$SERVER" -w '%{http_code}' "https://$n/" || true)
    [ "${CI:-000}" != 000 ] && ok "direct to the internal address $SERVER: HTTP $CI (so the server is fine; the problem is DNS/NAT)" || bad "$n: not reachable even on the internal address $SERVER"
  fi
done

printf '\n%sSummary%s\n' "$B" "$N"
if [ ${#FINDINGS[@]} -eq 0 ]; then echo "  Everything works from this network."
else
  printf '  - %s\n' "${FINDINGS[@]}"
  cat <<'TXT'

  What to ask PSF IT / AOS, depending on the lines above:
   • "internal DNS record is different" → set psf.org.rw, www and accounts on the office DNS server to the SAME
     address the internet uses (or to the server's internal address 10.10.90.119 if the office reaches it directly),
     and remove any old record that points at the previous server.
   • "HTTPS over IPv4 does not connect" while it works on mobile data → enable NAT loopback (hairpin) on the firewall
     for 80/443, or add the split-DNS record above pointing to the internal address.
   • "IPv6 address does not work" → remove the AAAA records for these names until IPv6 is routed.
   • "no intermediate" → on the server: sudo bash ops/ssl/aos-cert.sh status, and make sure nginx uses fullchain.pem.
   • "firewall may be inspecting HTTPS" → ask IT to exclude *.psf.org.rw from SSL inspection.
TXT
fi
