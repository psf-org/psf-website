#!/usr/bin/env bash
# [LAPTOP] Make rev/revamp pushable again. Why the push failed: .gitignore had been deleted, so a "git add -A"
# put web-apex/node_modules (two 136 MB compiler files), .next build caches and __pycache__ into commits.
# GitHub refuses any file over 100 MB, and the 267 MB upload over the VPN kept breaking ("Connection reset").
#
#   bash tools/git_repair.sh            # check only: shows what is wrong, changes nothing
#   bash tools/git_repair.sh --fix      # repair: one clean commit on top of origin/main with only real source files
#
# What --fix does:
#   1. keeps everything as it is now in a backup branch  backup/rev-revamp-<date>  (nothing can be lost)
#   2. deletes the local tag v2.0.0 (it points at the bad commit; it is created again after the merge)
#   3. puts back .gitignore, takes node_modules, .next, __pycache__, .venv, .env files, uploads, dumps out of git
#      (the files stay on your disk, git just stops tracking them)
#   4. replaces the local commits since origin/main by ONE commit with the same source code
#   5. proves it: no file over 5 MB, no node_modules/.next/.env in the commit, size of what the push will send
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
FIX=0; [ "${1:-}" = "--fix" ] && FIX=1
red(){ printf '\033[1;31m%s\033[0m\n' "$*"; }; ok(){ printf '\033[1;32m%s\033[0m\n' "$*"; }; say(){ printf '\n\033[1m== %s\033[0m\n' "$*"; }
JUNK=(':(glob)**/node_modules/**' ':(glob)**/.next/**' ':(glob)**/__pycache__/**' ':(glob)**/*.pyc' ':(glob)**/.venv/**'
      ':(glob)**/.env' ':(glob)**/.env.local' ':(glob)**/.env.production' ':(glob)api/uploads/**' ':(glob)**/*.dump'
      ':(glob)server-inventory-*.txt' ':(glob)**/.pytest_cache/**' ':(glob)**/.ruff_cache/**' ':(glob).step8/**' ':(glob).step9/**')

say "Fetching origin"
git fetch origin --prune --tags 2>/dev/null || git fetch origin --prune
BRANCH=$(git rev-parse --abbrev-ref HEAD)
BASE=$(git merge-base HEAD origin/main)
echo "branch: $BRANCH   base (last commit shared with GitHub main): $(git log -1 --format='%h %s' "$BASE")"
echo "local commits not on GitHub: $(git rev-list --count "$BASE"..HEAD)"

say "What the push would send"
BIG=$(git rev-list --objects "$BASE"..HEAD | git cat-file --batch-check='%(objecttype) %(objectsize) %(rest)' | awk '$1=="blob" && $2>5000000 {printf "  %6.1f MB  %s\n", $2/1048576, $3}' | sort -rn | head -20)
JUNKN=$(git diff --name-only "$BASE" HEAD -- "${JUNK[@]}" | wc -l)
[ -n "$BIG" ] && { red "files over 5 MB in the commits:"; echo "$BIG"; } || ok "no file over 5 MB"
[ "$JUNKN" -gt 0 ] && red "$JUNKN generated/secret files tracked (node_modules, .next, __pycache__, .env …)" || ok "no generated or secret files tracked"
[ -f .gitignore ] && ok ".gitignore present" || red ".gitignore is missing"
git tag -l v2.0.0 | grep -q . && echo "local tag v2.0.0 → $(git log -1 --format='%h' v2.0.0)"

if [ "$FIX" = 0 ]; then
  [ -z "$BIG" ] && [ "$JUNKN" = 0 ] && [ -f .gitignore ] && { ok "Nothing to repair. Push: git push -u origin $BRANCH"; exit 0; }
  echo; echo "Run:  bash tools/git_repair.sh --fix"; exit 1
fi

say "Repairing"
[ "$BRANCH" = "main" ] && { red "You are on main. Switch to your work branch first: git switch rev/revamp"; exit 1; }
STAMP=$(date +%Y%m%d-%H%M)
git branch "backup/rev-revamp-$STAMP" HEAD && ok "backup branch: backup/rev-revamp-$STAMP (everything as it was)"
git tag -d v2.0.0 2>/dev/null && echo "local tag v2.0.0 deleted (will be made again after the merge)" || true
if [ ! -f .gitignore ]; then
  if git cat-file -e origin/main:.gitignore 2>/dev/null; then git show origin/main:.gitignore > .gitignore; else
    red ".gitignore missing everywhere: copy it from the Step 9 bundle, then run again"; exit 1; fi
fi
grep -qx 'node_modules/' .gitignore || printf '\nnode_modules/\n.next/\n__pycache__/\n.venv/\n' >> .gitignore
grep -qx 'server-inventory-\*.txt' .gitignore || printf 'server-inventory-*.txt\n.step*/\n' >> .gitignore

git reset -q --soft "$BASE"
git rm -r -q --cached --ignore-unmatch -- "${JUNK[@]}" >/dev/null
git add -A
git rm -r -q --cached --ignore-unmatch -- "${JUNK[@]}" >/dev/null
git commit -q -m "APEX revamp: Steps 1-9 (accounts dashboard, public site, API, migrations, ops, tools)" \
  -m "Squashed from backup/rev-revamp-$STAMP after removing node_modules, .next, __pycache__ and other generated files from git."
ok "one clean commit: $(git log -1 --format='%h %s')"

say "Proof"
BIG=$(git rev-list --objects "$BASE"..HEAD | git cat-file --batch-check='%(objecttype) %(objectsize) %(rest)' | awk '$1=="blob" && $2>5000000')
[ -z "$BIG" ] && ok "no file over 5 MB" || { red "still large files:"; echo "$BIG"; exit 1; }
[ "$(git ls-tree -r --name-only HEAD | grep -cE '(^|/)(node_modules|\.next|__pycache__|\.venv)/|(^|/)\.env(\.local)?$' || true)" = 0 ] \
  && ok "no node_modules, .next, __pycache__, .venv or .env in the commit" || { red "generated files still in the commit"; exit 1; }
SIZE=$(git rev-list --objects "$BASE"..HEAD | git pack-objects --stdout -q 2>/dev/null | wc -c)
ok "the push will send about $((SIZE / 1024)) KB (was ~267 MB)"
echo "files in the commit: $(git ls-tree -r --name-only HEAD | wc -l)"
echo
echo "Next:  git push -u origin $BRANCH        (then open the pull request on GitHub and merge it into main)"
