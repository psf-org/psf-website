#!/usr/bin/env bash
# [LAPTOP] Put everything in your working folder on GitHub as ONE clean commit, then (with --release) merge it into
# main and tag it. Built for the situation in GUIDE-020:
#   * thousands of files staged by mistake (web-apex/node_modules, .next, web/.env.local …)
#   * main on GitHub still tracks __pycache__ and .next files from before the history purge
#   * origin/rev/revamp has commits your local branch does not have ("rejected … non-fast-forward")
#   * a local tag v2.0.0 that points at an old commit ("tag 'v2.0.0' already exists")
#
#   bash tools/git_sync.sh                          # check only: what would be committed, deleted, pushed. Changes nothing.
#   bash tools/git_sync.sh --push -m "fix: …"       # commit + push the current branch (rev/revamp, feat/…, fix/…)
#   bash tools/git_sync.sh --release -m "…"         # same, then merge into main, push main, tag it (the server deploys main)
#   add --allow-delete when the check lists source files that should really be deleted from GitHub
#
# Your working folder is taken as the truth (run the tests and both builds first). The commit is made on top of
# GitHub's rev/revamp (or main if that branch does not exist yet), so the push is always a fast-forward: no force push,
# nobody's history is rewritten. Generated and secret files are never committed (they stay on your disk).
# Before anything changes, a backup branch backup/sync-<date> and a list of your staged files are kept.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
MODE=check; MSG=""; ALLOW_DELETE=0
while [ $# -gt 0 ]; do
  case "$1" in
    --push) MODE=push ;; --release) MODE=release ;; --allow-delete) ALLOW_DELETE=1 ;;
    -m) MSG=${2:?message after -m}; shift ;;
    *) sed -n 2,18p "$0"; exit 1 ;;
  esac
  shift
done
red(){ printf '\033[1;31m%s\033[0m\n' "$*"; }; ok(){ printf '\033[1;32m%s\033[0m\n' "$*"; }; say(){ printf '\n\033[1m== %s\033[0m\n' "$*"; }
BR=$(git rev-parse --abbrev-ref HEAD)
# Files every machine needs to set itself up: if they are missing locally they are taken back from GitHub, never deleted.
PROTECT=(api/.env.example web/.env.local.example web-apex/.env.local.example)
JUNK=(':(glob)**/node_modules/**' ':(glob)**/.next/**' ':(glob)**/__pycache__/**' ':(glob)**/*.pyc' ':(glob)**/.venv/**'
      ':(glob)**/.env' ':(glob)**/.env.local' ':(glob)**/.env.production' ':(glob)**/.env.*.local' ':(glob)api/uploads/**'
      ':(glob)**/*.dump' ':(glob)server-inventory-*.txt' ':(glob)**/.pytest_cache/**' ':(glob)**/.ruff_cache/**'
      ':(glob).step*/**' ':(glob)**/pnpm-workspace.yaml' ':(glob)**/*.tgz' ':(glob)**/first-passwords-*.csv')

for need in api web web-apex tools; do [ -d "$need" ] || { red "Run this from the psf-website repository"; exit 1; }; done
case "$BR" in
  main|HEAD) red "You are on '$BR'. Work on rev/revamp or a feat/… / fix/… branch:  git switch rev/revamp   (your files stay)"; exit 1 ;;
esac
git config core.hooksPath tools/hooks && chmod +x tools/hooks/* 2>/dev/null || true

say "Fetching GitHub"
git fetch origin --prune
if git rev-parse -q --verify "origin/$BR" >/dev/null; then BASE="origin/$BR"; else BASE="origin/main"; fi
for f in "${PROTECT[@]}"; do
  if [ ! -f "$f" ] && git cat-file -e "$BASE:$f" 2>/dev/null; then git show "$BASE:$f" > "$f"; ok "restored $f from GitHub (needed to set up a machine)"; fi
done
echo "commit will go on top of: $BASE ($(git log -1 --format='%h %s' "$BASE"))"
echo "local $BR: $(git log -1 --format='%h %s' HEAD)   behind $BASE by $(git rev-list --count HEAD.."$BASE"), ahead by $(git rev-list --count "$BASE"..HEAD)"

say ".gitignore"
touch .gitignore
for line in 'node_modules/' '.next/' '__pycache__/' '*.pyc' '.venv/' '.env' '.env.local' '.env.*.local' 'api/uploads/' '*.dump' \
            'server-inventory-*.txt' '.step*/' '.pytest_cache/' '.ruff_cache/' 'pnpm-workspace.yaml' '*.tgz' 'first-passwords-*.csv'; do
  grep -qxF "$line" .gitignore || { echo "$line" >> .gitignore; echo "  added $line"; }
done
ok ".gitignore covers node_modules, .next, __pycache__, .venv, .env files, uploads, dumps"

say "Building the commit in a scratch index (your real index is not touched yet)"
TMPIDX=$(mktemp); trap 'rm -f "$TMPIDX"' EXIT
export GIT_INDEX_FILE="$TMPIDX"
git read-tree "$BASE"
git rm -r -q --cached --ignore-unmatch -- "${JUNK[@]}" >/dev/null       # junk GitHub still tracks goes away
git add -A .                                                             # everything else as it is on disk
git rm -r -q --cached --ignore-unmatch -- "${JUNK[@]}" >/dev/null
ADDED=$(git diff --cached --name-only --diff-filter=A "$BASE" | wc -l)
CHANGED=$(git diff --cached --name-only --diff-filter=M "$BASE" | wc -l)
DELETED_LIST=$(git diff --cached --name-only --diff-filter=D "$BASE" -- . "${JUNK[@]/#:(glob)/:(exclude,glob)}" || true)
JUNK_GONE=$(git diff --cached --name-only --diff-filter=D "$BASE" | wc -l)
echo "new files: $ADDED   changed: $CHANGED   removed: $JUNK_GONE (of which generated files GitHub was tracking: $((JUNK_GONE - $(printf '%s' "$DELETED_LIST" | grep -c . || true))))"
# files retired on purpose (tools/retired-files.txt) are deleted without asking
if [ -n "$DELETED_LIST" ] && [ -f tools/retired-files.txt ]; then
  RETIRED=$(grep -vE '^\s*(#|$)' tools/retired-files.txt || true)
  GONE=$(printf '%s\n' "$DELETED_LIST" | grep -xF -f <(printf '%s\n' "$RETIRED") || true)
  [ -n "$GONE" ] && { echo "Retired on purpose (tools/retired-files.txt), removed from GitHub:"; printf '%s\n' "$GONE" | sed 's/^/   - /'; }
  DELETED_LIST=$(printf '%s\n' "$DELETED_LIST" | grep -vxF -f <(printf '%s\n' "$RETIRED") || true)
fi
if [ -n "$DELETED_LIST" ]; then
  echo "Source files on GitHub ($BASE) that are NOT in your folder and would be deleted:"
  printf '%s\n' "$DELETED_LIST" | sed 's/^/   - /' | head -60
fi
BIG=$(git ls-files -s | awk '{print $2}' | git cat-file --batch-check='%(objectsize) %(objectname)' | awk '$1>5000000' | wc -l)
SECRETS=$(git ls-files | grep -E '(^|/)(\.env|\.env\.local|[^/]*\.dump)$|node_modules/|\.next/|__pycache__/' | head -5 || true)
[ "$BIG" = 0 ] && ok "no file over 5 MB" || { red "$BIG files over 5 MB would be committed: add them to .gitignore"; exit 1; }
[ -z "$SECRETS" ] && ok "no .env, dump, node_modules, .next or __pycache__ in the commit" || { red "still in the commit:"; echo "$SECRETS"; exit 1; }
TREE=$(git write-tree)
unset GIT_INDEX_FILE

if [ -n "$DELETED_LIST" ] && [ "$MODE" != check ] && [ "$ALLOW_DELETE" != 1 ]; then
  red "Stopped: the files above exist on GitHub but not in your folder."
  echo "Keep them:   git checkout $BASE -- <file>   then run again"
  echo "Delete them: run again with --allow-delete"
  exit 1
fi

if [ "$MODE" = check ]; then
  [ -n "$DELETED_LIST" ] && echo && echo "If a file above should stay, restore it first:  git checkout $BASE -- <file>"
  echo; ok "Check done, nothing changed. To push:  bash tools/git_sync.sh --push   (or --release to also go live on main)"
  exit 0
fi

say "Committing"
STAMP=$(date +%Y%m%d-%H%M)
git branch -f "backup/sync-$STAMP" HEAD >/dev/null && ok "backup branch: backup/sync-$STAMP"
mkdir -p "$HOME/psf-private" && git diff --cached --name-only > "$HOME/psf-private/staged-before-sync-$STAMP.txt" || true
if [ "$(git rev-parse "$BASE^{tree}")" = "$TREE" ]; then
  ok "GitHub already has exactly these files"; COMMIT=$(git rev-parse "$BASE")
else
  [ -n "$MSG" ] || MSG="Update from $(git config user.name || whoami), $(date '+%Y-%m-%d %H:%M')"
  COMMIT=$(git commit-tree "$TREE" -p "$BASE" -m "$MSG" -m "Made by tools/git_sync.sh from the tested working folder ($ADDED new, $CHANGED changed files).")
fi
git reset -q --mixed "$COMMIT"           # branch now = that commit; your real index matches it, your files untouched
ok "$BR is now $(git log -1 --format='%h %s')"
[ -n "$(git status --porcelain)" ] && { red "Unexpected: files still differ after the commit:"; git status --short | head; exit 1; }
SIZE=$(git rev-list --objects "$BASE..HEAD" | git pack-objects --stdout -q 2>/dev/null | wc -c)
echo "push size: about $((SIZE / 1024)) KB"

say "Pushing $BR"
git push -u origin "$BR"
ok "GitHub rev/revamp = $(git rev-parse --short HEAD)"

[ "$MODE" = release ] || { echo; echo "Next, to go live:  bash tools/git_sync.sh --release"; exit 0; }

say "Releasing to main"
# merge in a separate temporary folder, so your working folder (node_modules, .next, .env) is never touched
WT=$(mktemp -d); git worktree add -q --detach "$WT" origin/main
( cd "$WT" && git merge -q --no-ff "$BR" -m "Release: ${MSG:-merge $BR} ($(git rev-parse --short "$BR"))" ) \
  || { git worktree remove --force "$WT"; red "main and $BR conflict: tell Claude, nothing was pushed to main"; exit 1; }
MERGED=$(git -C "$WT" rev-parse HEAD)
git worktree remove --force "$WT"
git push origin "$MERGED:refs/heads/main"
git branch -f main "$MERGED" >/dev/null
TAG="release-$(date +%Y%m%d-%H%M)"     # one tag per release: the server can go back to any of them (deploy.sh --at <tag>)
git tag -a "$TAG" -m "${MSG:-Release of $BR}" "$MERGED"
git push origin "$TAG"
ok "GitHub main = $(git rev-parse --short "$MERGED"), tag $TAG pushed. The server picks up main within 3 minutes (psf-autodeploy)."
