#!/usr/bin/env bash
# [LAPTOP] Copy the old server's backup (made by ops/server/backup-old-server.sh) and prove it arrived intact.
#   bash tools/pull_old_backup.sh            # default host alias psf-new
#   HOST=psf-old bash tools/pull_old_backup.sh
# Lands in ~/psf-private/old-server/ (only you can read it). Prints what is inside. Retries if the VPN drops.
set -euo pipefail
HOST=${HOST:-psf-new}
DEST=~/psf-private/old-server
install -d -m 700 ~/psf-private "$DEST"
f=$(ssh "$HOST" 'ls -1t ~/psf-old-server-*.tar.gz 2>/dev/null | head -1') || true
[ -n "$f" ] || { echo "No backup on $HOST. First run there: sudo bash ~/backup-old-server.sh"; exit 1; }
for i in 1 2 3; do
  rsync -av --partial --progress "$HOST:$f" "$HOST:$f.sha256" "$DEST/" && break
  echo "copy interrupted, retry $i/3 in 5 s…"; sleep 5
done
cd "$DEST"
name=$(basename "$f")
remote=$(awk '{print $1}' "$name.sha256")
local_sum=$(sha256sum "$name" | awk '{print $1}')
chmod 600 "$name" "$name.sha256"
if [ "$remote" != "$local_sum" ]; then echo "CHECKSUM MISMATCH: do NOT format the server. Run this again."; exit 1; fi
echo "checksum OK ($local_sum)"
echo "Inside:"; tar -tzf "$name" | awk -F/ 'NF<=3' | sort | head -60
tar -xzf "$name" -O --wildcards '*/README.txt' 2>/dev/null || true
echo
echo "Backup is safe on this laptop: $DEST/$name ($(du -h "$name" | cut -f1))."
echo "Keep a second copy (external disk) before AOS formats the server."
