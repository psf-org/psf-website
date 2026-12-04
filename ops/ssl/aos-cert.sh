#!/usr/bin/env bash
# PSF paid wildcard certificate (*.psf.org.rw + psf.org.rw, from AOS / DigiCert RapidSSL).
# Run as psfadmin with sudo on the server:
#   sudo bash ops/ssl/aos-cert.sh csr                 new private key + CSR to send to AOS (key never leaves the server)
#   sudo bash ops/ssl/aos-cert.sh check   <files…>   verify what AOS sent: key match, names, chain, expiry
#   sudo bash ops/ssl/aos-cert.sh install <files…>   install it and switch every psf.org.rw site to it
#        <files…> = what AOS sends, in any order, e.g.  psf.org.rw.crt psf.org.rw.pem   (PEM or DER, .crt/.pem/.cer/
#        .p7b; certificate, CA bundle / intermediate, and even a private key if AOS made the CSR themselves)
#   sudo bash ops/ssl/aos-cert.sh rollback            switch every site back to Let's Encrypt
#   sudo bash ops/ssl/aos-cert.sh status              what each site uses now, and days left
#   sudo bash ops/ssl/aos-cert.sh expiry [days]       exit 1 if the live certificate expires within [days] (default 30)
#   sudo bash ops/ssl/aos-cert.sh guard               daily (psf-ssl-guard.timer): paid certificate ends within 14 days
#                                                    or is broken → back to Let's Encrypt at once, and an SMS alert
# nginx keeps reading /etc/ssl/managed/live/<domain>/{fullchain,privkey}.pem. Only those symlinks change.
set -euo pipefail

SSL_ROOT="${SSL_ROOT:-/etc/ssl/managed}"
LE_LIVE="${LE_LIVE:-/etc/letsencrypt/live}"
AOS_DIR="$SSL_ROOT/aos/psf.org.rw"
NEW_DIR="$SSL_ROOT/aos/pending"
LIVE="$SSL_ROOT/live"
NGINX_TEST="${NGINX_TEST:-nginx -t}"
NGINX_RELOAD="${NGINX_RELOAD:-systemctl reload nginx}"
NAMES="psf.org.rw *.psf.org.rw"
TMPD=$(mktemp -d); trap 'rm -rf "$TMPD"' EXIT

say(){ printf '\033[1;32m== %s\033[0m\n' "$*"; }
die(){ printf '\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || [ -n "${ALLOW_NONROOT:-}" ] || die "run with sudo"

pubhash(){
  if [ "$1" = pkey ]; then openssl pkey -in "$2" -pubout 2>/dev/null; else openssl "$1" -in "$2" -noout -pubkey 2>/dev/null; fi \
    | openssl pkey -pubin -outform DER 2>/dev/null | sha256sum | cut -c1-16
}

domains(){
  local d
  for d in "$LIVE"/*; do
    [ -e "$d" ] || continue
    d=$(basename "$d")
    case "$d" in psf.org.rw|*.psf.org.rw) echo "$d" ;; esac
  done
}

split_chain(){
  local src=$1 out=$2
  rm -rf "$out" && mkdir -p "$out"
  awk -v o="$out" '/-----BEGIN CERTIFICATE-----/{n++} n{print > (o "/c" n ".pem")} /-----END CERTIFICATE-----/{close(o "/c" n ".pem")}' "$src"
  ls "$out"/c*.pem >/dev/null 2>&1 || die "no certificate found in $src"
}

key_for(){
  local leafhash=$1 k
  for k in "$NEW_DIR/privkey.pem" "$AOS_DIR/privkey.pem"; do
    [ -f "$k" ] && [ "$(pubhash pkey "$k")" = "$leafhash" ] && { echo "$k"; return 0; }
  done
  return 1
}

MODE_FILE=${MODE_FILE:-/etc/psf/ssl-mode}
set_mode(){ install -d -m 755 "$(dirname "$MODE_FILE")" 2>/dev/null && echo "$1" > "$MODE_FILE" || true; }

gather(){ # all files AOS sent → one PEM with every certificate ($TMPD/bundle.pem); a private key among them → $TMPD/sent.key
  local f out=$TMPD/bundle.pem
  : > "$out"; rm -f "$TMPD/sent.key"
  [ $# -gt 0 ] || die "give the file(s) AOS sent, e.g.  psf.org.rw.crt psf.org.rw.pem"
  for f in "$@"; do
    [ -f "$f" ] || die "file not found: $f"
    tr -d '\r' < "$f" > "$TMPD/in.pem"
    if grep -q -- '-----BEGIN [A-Z ]*PRIVATE KEY-----' "$TMPD/in.pem"; then
      awk '/-----BEGIN [A-Z ]*PRIVATE KEY-----/{p=1} p{print} /-----END [A-Z ]*PRIVATE KEY-----/{p=0}' "$TMPD/in.pem" > "$TMPD/sent.key"
      chmod 600 "$TMPD/sent.key"; echo "found   : a private key in $(basename "$f") (AOS made the key: it will be checked and used)"
    fi
    if grep -q -- '-----BEGIN CERTIFICATE-----' "$TMPD/in.pem"; then
      awk '/-----BEGIN CERTIFICATE-----/{p=1} p{print} /-----END CERTIFICATE-----/{p=0}' "$TMPD/in.pem" >> "$out"
    elif grep -q -- '-----BEGIN PKCS7-----' "$TMPD/in.pem"; then
      openssl pkcs7 -in "$TMPD/in.pem" -print_certs 2>/dev/null | grep -v '^subject=\|^issuer=' >> "$out"
    elif openssl x509 -inform DER -in "$f" -out "$TMPD/der.pem" 2>/dev/null; then
      cat "$TMPD/der.pem" >> "$out"
    elif openssl pkcs7 -inform DER -in "$f" -print_certs 2>/dev/null | grep -q BEGIN; then
      openssl pkcs7 -inform DER -in "$f" -print_certs 2>/dev/null | grep -v '^subject=\|^issuer=' >> "$out"
    elif ! grep -q -- 'PRIVATE KEY' "$TMPD/in.pem"; then
      die "$(basename "$f"): not a certificate file I can read (PEM, DER or PKCS#7 expected)"
    fi
  done
  grep -q -- '-----BEGIN CERTIFICATE-----' "$out" || die "no certificate found in: $*"
}

check(){
  [ $# -gt 0 ] || die "usage: check <file(s) from AOS>"
  local src tmp leaf i n subj iss san end days leafhash key
  gather "$@"; src=$TMPD/bundle.pem
  tmp="$TMPD/check"
  split_chain "$src" "$tmp"
  leaf=""
  for i in "$tmp"/c*.pem; do
    if ! openssl x509 -in "$i" -noout -ext basicConstraints 2>/dev/null | grep -q 'CA:TRUE'; then leaf=$i; break; fi
  done
  [ -n "$leaf" ] || die "no server certificate in $src (only CA certificates)"
  subj=$(openssl x509 -in "$leaf" -noout -subject | sed 's/^subject=//')
  iss=$(openssl x509 -in "$leaf" -noout -issuer | sed 's/^issuer=//')
  san=$(openssl x509 -in "$leaf" -noout -ext subjectAltName 2>/dev/null | tail -n +2 | tr -d ' ')
  end=$(openssl x509 -in "$leaf" -noout -enddate | cut -d= -f2)
  days=$(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
  echo "subject : $subj"
  echo "issuer  : $iss"
  echo "names   : $san"
  echo "expires : $end ($days days)"
  for n in $NAMES; do echo ",$san," | grep -q ",DNS:$n," || die "certificate does not cover $n"; done
  [ "$days" -gt 0 ] || die "certificate has expired"
  n=0
  for i in "$tmp"/c*.pem; do [ "$i" = "$leaf" ] && continue; openssl x509 -in "$i" -noout -ext basicConstraints 2>/dev/null | grep -q 'CA:TRUE' && n=$((n+1)); done
  [ "$n" -ge 1 ] || die "the intermediate (CA bundle) is missing: ask AOS for it (often psf.org.rw.pem or ca-bundle.crt) and give all files: sudo psf ssl install <crt> <pem>"
  cat "$tmp"/c*.pem > "$tmp/all.pem"
  openssl verify ${CA_FILE:+-CAfile "$CA_FILE"} -untrusted "$tmp/all.pem" "$leaf" >/dev/null 2>&1 || die "chain does not verify against the system CA store"
  leafhash=$(pubhash x509 "$leaf")
  if [ -f "$TMPD/sent.key" ] && [ "$(pubhash pkey "$TMPD/sent.key")" = "$leafhash" ]; then
    install -d -m 700 "$NEW_DIR"; [ -f "$NEW_DIR/privkey.pem" ] && mv "$NEW_DIR/privkey.pem" "$NEW_DIR/privkey.pem.ours-$(date +%s)"
    install -m 600 "$TMPD/sent.key" "$NEW_DIR/privkey.pem"
  fi
  key=$(key_for "$leafhash") || die "no private key on this server matches this certificate. It was made from a CSR generated elsewhere: run 'csr' here and ask AOS to re-key (re-issue) with the new CSR."
  echo "key     : $key (matches)"
  echo "chain   : OK ($n CA certificate(s))"
  [ "$days" -lt 30 ] && echo "WARNING : fewer than 30 days left: ask AOS to renew now"
  return 0
}

cmd_csr(){
  [ -f "$NEW_DIR/privkey.pem" ] && die "$NEW_DIR/privkey.pem already exists (a CSR is pending). Delete it only if you want a different key."
  install -d -m 700 -o root -g root "$SSL_ROOT/aos" "$NEW_DIR"
  umask 077
  openssl req -new -newkey rsa:2048 -nodes -sha256 \
    -keyout "$NEW_DIR/privkey.pem" -out "$NEW_DIR/psf.org.rw.csr" \
    -subj "/C=RW/ST=Kigali/L=Kigali/O=Private Sector Federation/OU=Information Technology/CN=*.psf.org.rw" \
    -addext "subjectAltName=DNS:psf.org.rw,DNS:*.psf.org.rw" 2>/dev/null
  chmod 600 "$NEW_DIR/privkey.pem"; chmod 644 "$NEW_DIR/psf.org.rw.csr"
  openssl req -in "$NEW_DIR/psf.org.rw.csr" -noout -verify -subject
  say "Send this CSR to AOS (it contains no secret). The key stays in $NEW_DIR/privkey.pem"
  cat "$NEW_DIR/psf.org.rw.csr"
}

cmd_check(){ check "$@"; say "Certificate is good to install:  sudo psf ssl install $*"; }

cmd_install(){
  local src tmp leaf i leafhash key d stamp
  check "$@"
  src=$TMPD/bundle.pem
  tmp="$TMPD/install"
  split_chain "$src" "$tmp"
  leaf=""
  for i in "$tmp"/c*.pem; do openssl x509 -in "$i" -noout -ext basicConstraints 2>/dev/null | grep -q 'CA:TRUE' || { leaf=$i; break; }; done
  leafhash=$(pubhash x509 "$leaf")
  key=$(key_for "$leafhash")
  {
    cat "$leaf"
    for i in "$tmp"/c*.pem; do
      [ "$i" = "$leaf" ] && continue
      [ "$(openssl x509 -in "$i" -noout -subject)" = "subject=$(openssl x509 -in "$i" -noout -issuer | sed 's/^issuer=//')" ] && continue
      cat "$i"
    done
  } > "$tmp/fullchain.pem"
  stamp=$(date +%F_%H%M)
  install -d -m 755 -o root -g root "$SSL_ROOT/aos"
  if [ -d "$AOS_DIR" ] && [ "$key" != "$AOS_DIR/privkey.pem" ]; then mv "$AOS_DIR" "$SSL_ROOT/aos/old-$stamp"; fi
  install -d -m 755 -o root -g root "$AOS_DIR"
  if [ "$key" != "$AOS_DIR/privkey.pem" ]; then install -m 600 -o root -g root "$key" "$AOS_DIR/privkey.pem"; fi
  install -m 644 -o root -g root "$tmp/fullchain.pem" "$AOS_DIR/fullchain.pem"
  install -m 644 -o root -g root "$src" "$AOS_DIR/original-from-aos.pem"
  [ "$(pubhash x509 "$AOS_DIR/fullchain.pem")" = "$(pubhash pkey "$AOS_DIR/privkey.pem")" ] || die "installed files do not match (nothing switched)"
  [ "$key" = "$NEW_DIR/privkey.pem" ] && rm -rf "$NEW_DIR"
  say "Switching sites to the AOS certificate"
  for d in $(domains); do
    if [ -e "$LIVE/$d" ] && [ ! -L "$LIVE/$d" ]; then mv "$LIVE/$d" "$LIVE/$d.dir-$stamp"; fi
    ln -sfn "$AOS_DIR" "$LIVE/$d"
    echo "  $d -> $AOS_DIR"
  done
  if ! $NGINX_TEST; then
    say "nginx test failed: switching back to Let's Encrypt"
    cmd_rollback
    die "AOS certificate not activated"
  fi
  $NGINX_RELOAD
  set_mode paid
  say "Done: every PSF site now uses the AOS certificate. Let's Encrypt keeps renewing in the background as the backup."
}

le_for(){ # valid Let's Encrypt lineage covering $1 with the most days left (the lineage may be named after another name)
  local c best="" bestend=0 end
  for c in "$LE_LIVE"/*/fullchain.pem; do
    [ -f "$c" ] || continue
    openssl x509 -in "$c" -noout -ext subjectAltName 2>/dev/null | tr ',' '\n' | sed 's/^ *DNS://' | grep -qxF "$1" || continue
    end=$(date -d "$(openssl x509 -in "$c" -noout -enddate | cut -d= -f2)" +%s)
    [ "$end" -gt "$(date +%s)" ] && [ "$end" -gt "$bestend" ] && { best=${c%/fullchain.pem}; bestend=$end; }
  done
  [ -n "$best" ] && echo "$best"
}

cmd_rollback(){
  local d target
  for d in $(domains); do
    target=$(le_for "$d" || true)
    [ -n "$target" ] || { echo "  $d: no valid Let's Encrypt certificate covers it, left as is (run ops/ssl/free-ssl.sh fix)"; continue; }
    ln -sfn "$target" "$LIVE/$d"
    echo "  $d -> $target"
  done
  $NGINX_TEST && $NGINX_RELOAD
  set_mode free
}

cmd_guard(){ # paid certificate near its end, missing or broken → Let's Encrypt now (+ SMS); free certificate → nothing
  local mode f end days
  mode=$(cat "$MODE_FILE" 2>/dev/null || echo free)
  [ "$mode" = paid ] || { echo "free certificate (Let's Encrypt) in use: certbot renews it"; return 0; }
  f="$AOS_DIR/fullchain.pem"
  if [ -f "$f" ] && [ -f "$AOS_DIR/privkey.pem" ] && [ "$(pubhash x509 "$f")" = "$(pubhash pkey "$AOS_DIR/privkey.pem")" ]; then
    end=$(openssl x509 -in "$f" -noout -enddate | cut -d= -f2)
    days=$(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
    if [ "$days" -ge 14 ]; then echo "paid AOS certificate OK: $days days left"; [ "$days" -lt 45 ] && echo "ask AOS to renew it now"; return 0; fi
    echo "paid AOS certificate ends in $days days: switching to Let's Encrypt"
  else
    echo "paid AOS certificate missing or broken: switching to Let's Encrypt"
  fi
  cmd_rollback
  command -v psf-watch >/dev/null && psf-watch notify "SSL: the paid AOS certificate ends in ${days:-0} days or is broken; the sites were switched to the free Let's Encrypt certificate. Renew with AOS, then: sudo psf ssl install <files>" || true
}

cmd_status(){
  local d f end days who
  for d in $(domains); do
    f="$LIVE/$d/fullchain.pem"
    [ -f "$f" ] || { printf '%-24s missing %s\n' "$d" "$f"; continue; }
    end=$(openssl x509 -in "$f" -noout -enddate | cut -d= -f2)
    days=$(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
    who=$(openssl x509 -in "$f" -noout -issuer | sed -E 's/.*CN ?= ?//')
    printf '%-24s %-28s %4s days  -> %s\n' "$d" "$who" "$days" "$(readlink -f "$LIVE/$d")"
  done
}

cmd_expiry(){
  local limit=${1:-30} d f end days bad=0
  for d in $(domains); do
    f="$LIVE/$d/fullchain.pem"; [ -f "$f" ] || continue
    end=$(openssl x509 -in "$f" -noout -enddate | cut -d= -f2)
    days=$(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
    [ "$days" -lt "$limit" ] && { echo "$d expires in $days days ($end)"; bad=1; }
  done
  return $bad
}

case "${1:-}" in
  csr) cmd_csr ;;
  check) shift; cmd_check "$@" ;;
  install) shift; cmd_install "$@" ;;
  guard) cmd_guard ;;
  rollback) cmd_rollback ;;
  status) cmd_status ;;
  expiry) cmd_expiry "${2:-30}" ;;
  *) sed -n '2,15p' "$0"; exit 2 ;;
esac
