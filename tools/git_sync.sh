#!/usr/bin/env bash
# [LAPTOP] Put everything in your working folder on GitHub as ONE clean commit, then (with --release) merge it into
# main and tag it. Built for the situation in GUIDE-020:
#   * thousands of files staged by mistake (web-apex/node_modules, .next, web/.env.local …)
#   * main on GitHub still tracks __pycache__ and .next files from before the history purge
#   * origin/rev/revamp has commits your local branch does not have ("rejected … non-fast-forward")
#   * a local tag v2.0.0 that points at an old commit ("tag 'v2.0.0' already exists")
#
#   bash tools/git_sync.sh              # check only: shows what would be committed, deleted and pushed. Changes nothing.
#   bash tools/git_sync.sh --push       # commit + push rev/revamp
#   bash tools/git_sync.sh --release    # same, then merge into main, push main, tag v2.0.0 and push the tag
#
# Your working folder is taken as the truth (it is what passed 121 tests and both builds). The commit is made on top of
# GitHub's rev/revamp (or main if that branch does not exist yet), so the push is always a fast-forward: no force push,
# nobody's history is rewritten. Generated and secret files are never committed (they stay on your disk).
# Before anything changes, a backup branch backup/sync-<date> and a list of your staged files are kept.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
MODE=check; case "${1:-}" in --push) MODE=push ;; --release) MODE=release ;; "") ;; *) sed -n 2,17p "$0"; exit 1 ;; esac
red(){ printf '\033[1;31m%s\033[0m\n' "$*"; }; ok(){ printf '\033[1;32m%s\033[0m\n' "$*"; }; say(){ printf '\n\033[1m== %s\033[0m\n' "$*"; }
BR=rev/revamp
JUNK=(':(glob)**/node_modules/**' ':(glob)**/.next/**' ':(glob)**/__pycache__/**' ':(glob)**/*.pyc' ':(glob)**/.venv/**'
      ':(glob)**/.env' ':(glob)**/.env.local' ':(glob)**/.env.production' ':(glob)**/.env.*.local' ':(glob)api/uploads/**'
      ':(glob)**/*.dump' ':(glob)server-inventory-*.txt' ':(glob)**/.pytest_cache/**' ':(glob)**/.ruff_cache/**'
      ':(glob).step*/**' ':(glob)**/pnpm-workspace.yaml' ':(glob)**/*.tgz')

for need in api web web-apex tools; do [ -d "$need" ] || { red "Run this from the psf-website repository"; exit 1; }; done
[ "$(git rev-parse --abbrev-ref HEAD)" = "$BR" ] || { red "Switch first:  git switch $BR   (your files stay as they are)"; exit 1; }

say "Fetching GitHub"
git fetch origin --prune
if git rev-parse -q --verify "origin/$BR" >/dev/null; then BASE="origin/$BR"; else BASE="origin/main"; fi
echo "commit will go on top of: $BASE ($(git log -1 --format='%h %s' "$BASE"))"
echo "local $BR: $(git log -1 --format='%h %s' HEAD)   behind $BASE by $(git rev-list --count HEAD.."$BASE"), ahead by $(git rev-list --count "$BASE"..HEAD)"

say ".gitignore"
touch .gitignore
for line in 'node_modules/' '.next/' '__pycache__/' '*.pyc' '.venv/' '.env' '.env.local' '.env.*.local' 'api/uploads/' '*.dump' \
            'server-inventory-*.txt' '.step*/' '.pytest_cache/' '.ruff_cache/' 'pnpm-workspace.yaml' '*.tgz'; do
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
  COMMIT=$(git commit-tree "$TREE" -p "$BASE" -m "APEX revamp Steps 1-10: dashboard, public site, API, migrations, ops, tools" \
           -m "One commit made by tools/git_sync.sh from the tested working folder. Generated files removed from git.")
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
( cd "$WT" && git merge -q --no-ff "$BR" -m "Release: merge $BR ($(git rev-parse --short "$BR"))" ) \
  || { git worktree remove --force "$WT"; red "main and $BR conflict: tell Claude, nothing was pushed to main"; exit 1; }
MERGED=$(git -C "$WT" rev-parse HEAD)
git worktree remove --force "$WT"
git push origin "$MERGED:refs/heads/main"
git branch -f main "$MERGED" >/dev/null
if git rev-parse -q --verify refs/tags/v2.0.0 >/dev/null; then
  if git ls-remote --exit-code --tags origin v2.0.0 >/dev/null 2>&1; then
    TAG="v2.0.$(date +%Y%m%d%H%M)"; red "Tag v2.0.0 already exists on GitHub: this release is tagged $TAG"
  else
    git tag -d v2.0.0 >/dev/null; echo "old local tag v2.0.0 (never reached GitHub) removed"; TAG=v2.0.0
  fi
else TAG=v2.0.0; fi
git tag -a "$TAG" -m "APEX revamp go-live" "$MERGED"
git push origin "$TAG"
ok "GitHub main = $(git rev-parse --short "$MERGED"), tag $TAG pushed. The server deploys main with tools/deploy.sh."
