#!/usr/bin/env bash
# [LAPTOP] Pack what the bare server needs before it has the repository: ~/psf-private/psf-kit.tgz
#   bash tools/server_kit.sh                 base/ (start.sh, psf), server/ (bootstrap.sh, harden.sh, sandbox.sh),
#                                            (key: ~/.ssh/psf_base.pub if it exists, else ~/.ssh/psf_account.pub)
#                                            security/psf_watch.py and your PUBLIC key ~/.ssh/psf_account.pub
# Then:  scp ~/psf-private/psf-kit.tgz root@10.10.90.119:     (root password from AOS, the only time it is used)
set -euo pipefail
cd "$(dirname "$0")/.."
KEY=${KEY:-$( [ -s "$HOME/.ssh/psf_base.pub" ] && echo "$HOME/.ssh/psf_base.pub" || echo "$HOME/.ssh/psf_account.pub" )}
OUT=$HOME/psf-private/psf-kit.tgz
[ -s "$KEY" ] || { echo "no $KEY (make it: ssh-keygen -y -f ~/.ssh/psf_account > ~/.ssh/psf_account.pub)"; exit 1; }
grep -q 'PRIVATE KEY' "$KEY" && { echo "$KEY is a PRIVATE key: never send it"; exit 1; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/psf-kit/base" "$T/psf-kit/server" "$T/psf-kit/security"
cp ops/base/start.sh ops/base/psf "$T/psf-kit/base/"
cp ops/server/bootstrap.sh ops/server/harden.sh ops/server/sandbox.sh "$T/psf-kit/server/"
cp ops/security/psf_watch.py "$T/psf-kit/security/"
cp "$KEY" "$T/psf-kit/psf_account.pub"
git log -1 --format='kit from commit %h (%cd)' > "$T/psf-kit/VERSION" 2>/dev/null || date > "$T/psf-kit/VERSION"
mkdir -p "$(dirname "$OUT")"; chmod 700 "$(dirname "$OUT")"
tar -C "$T" -czf "$OUT" psf-kit
echo "kit: $OUT ($(du -h "$OUT" | cut -f1))  · public key: $(cut -c1-30 "$KEY")…"
echo "next: scp $OUT root@10.10.90.119:   then   ssh root@10.10.90.119"
