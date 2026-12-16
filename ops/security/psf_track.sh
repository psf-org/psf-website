#!/usr/bin/env bash
# psf-track (GUIDE-031): a history of every file change on the server, with undo.
# Installed as /usr/local/sbin/psf-track by "bootstrap.sh cli". psf-watch takes a snapshot every 5 minutes;
# "sudo psf changes" / "sudo psf rollback" are the friendly way to use it.
#
#   psf-track snapshot [--quiet] [label]   record what changed since the last snapshot (who was logged in, psf calls)
#   psf-track log [24h|7d|30d|all] [path]  list the snapshots that changed something (newest first)
#   psf-track show <id> [path]             what exactly changed in that snapshot (diff)
#   psf-track rollback <id> [path…]        put back the files as they were BEFORE that snapshot (all its files, or
#                                          only the paths given). A snapshot is taken first, so a rollback can itself
#                                          be rolled back. Owners and permissions of existing files are kept.
#
# What is tracked: /etc (not passwords or SSH host keys), the website code /opt/apps/psf-site (not uploads,
# node_modules, builds, .venv), /usr/local/sbin, /var/www. The history lives in /var/lib/psf/track (root only).
set -uo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run with sudo" >&2; exit 1; }
REPO=/var/lib/psf/track
export GIT_DIR=$REPO/.git GIT_WORK_TREE=/
export GIT_AUTHOR_NAME=psf-track GIT_AUTHOR_EMAIL=psf-track@psf-base GIT_COMMITTER_NAME=psf-track GIT_COMMITTER_EMAIL=psf-track@psf-base
PATHS=(etc opt/apps/psf-site usr/local/sbin var/www)
LOGD=/var/log/psf
g(){ git -c core.quotepath=off -c safe.directory='*' "$@"; }

init(){
  [ -d "$GIT_DIR" ] && return 0
  install -d -m 700 "$REPO"
  g init -q
  g config core.fileMode true
  g config gc.auto 256
  cat > "$GIT_DIR/info/exclude" <<'EOF'
/etc/shadow*
/etc/gshadow*
/etc/ssh/ssh_host_*
/etc/ld.so.cache
/etc/.pwd.lock
/etc/mtab
/opt/apps/psf-site/.git/
/opt/apps/psf-site/api/uploads/
/opt/apps/psf-site/**/node_modules/
/opt/apps/psf-site/**/.next/
/opt/apps/psf-site/**/.venv/
/opt/apps/psf-site/**/.pnpm-store/
__pycache__/
*.pyc
*.swp
*.log
EOF
}

snapshot(){
  local quiet=0 label=""
  [ "${1:-}" = --quiet ] && { quiet=1; shift; }
  label=${*:-}
  init
  cd / || exit 1
  local have=() p
  for p in "${PATHS[@]}"; do [ -e "/$p" ] && have+=("$p"); done
  g add -A -- "${have[@]}" 2>/dev/null
  if g diff --cached --quiet 2>/dev/null && g rev-parse -q --verify HEAD >/dev/null; then
    [ "$quiet" = 1 ] || echo "no change since the last snapshot"
    return 0
  fi
  local who since n first=0
  g rev-parse -q --verify HEAD >/dev/null || first=1
  who=$(who | awk '{print $1}' | sort -u | paste -sd, -)
  since=$(g log -1 --format=%cI 2>/dev/null || true)
  n=$(g diff --cached --name-only | wc -l)
  {
    if [ "$first" = 1 ]; then echo "first snapshot (starting point)"; else
      echo "${label:-auto}: $n file(s) changed · logged in: ${who:-nobody}"
      echo
      echo "psf commands since the previous snapshot:"
      if [ -n "$since" ] && [ -f "$LOGD/actions.log" ]; then
        awk -v s="$(date -d "$since" '+%F %T')" '($1" "$2) >= s' "$LOGD/actions.log" | grep -v ' changes \| rollback ' | tail -20
      fi
      [ -f /opt/apps/psf-site/.git/HEAD ] && echo && echo "website code: $(git -C /opt/apps/psf-site log -1 --format='%h %s' 2>/dev/null)"
    fi
  } > /tmp/.psf-track-msg
  g commit -q -F /tmp/.psf-track-msg
  rm -f /tmp/.psf-track-msg
  [ "$quiet" = 1 ] || echo "snapshot $(g rev-parse --short HEAD): $n file(s)"
}

log_(){
  init
  local p=${1:-7d} since=()
  case "$p" in 24h) since=(--since="24 hours ago") ;; 7d) since=(--since="7 days ago") ;; 30d) since=(--since="30 days ago") ;;
    all) since=() ;; *) since=(--since="7 days ago"); set -- 7d "$@" ;; esac
  shift || true
  cd / || exit 1
  local spec=(); [ $# -gt 0 ] && spec=(-- "${@#/}")
  g log "${since[@]}" --date=format:'%a %d %b %H:%M' --format='%n%C(yellow)%h%C(reset)  %ad  %s' --stat=120,80 "${spec[@]}" 2>/dev/null \
    | sed 's/^ \(.*|\)/   \1/' | head -400
}

show(){
  init
  local id=${1:?psf-track show <id> [path]}; shift
  cd / || exit 1
  local spec=(); [ $# -gt 0 ] && spec=(-- "${@#/}")
  g show --stat --patch --format='%C(yellow)%h%C(reset)  %cd%n%B' "$id" "${spec[@]}" | head -600
}

rollback(){
  init
  local id=${1:?psf-track rollback <id> [path…]}; shift
  g rev-parse -q --verify "$id^{commit}" >/dev/null || { echo "no snapshot $id (see: sudo psf changes)"; exit 1; }
  g rev-parse -q --verify "$id^" >/dev/null || { echo "$id is the starting point: nothing before it"; exit 1; }
  snapshot --quiet "before rollback of $id"
  local files f st own mode n=0
  cd / || exit 1
  if [ $# -gt 0 ]; then mapfile -t files < <(g diff --name-only "$id^" "$id" -- "${@#/}")
  else mapfile -t files < <(g diff --name-only "$id^" "$id"); fi
  [ ${#files[@]} -gt 0 ] || { echo "that snapshot did not change those paths"; exit 1; }
  for f in "${files[@]}"; do
    if g cat-file -e "$id^:$f" 2>/dev/null; then
      if [ -e "/$f" ]; then own=$(stat -c '%u:%g' "/$f"); mode=$(stat -c '%a' "/$f"); else own=$(stat -c '%u:%g' "$(dirname "/$f")" 2>/dev/null || echo 0:0); mode=644; fi
      install -d "$(dirname "/$f")"
      g show "$id^:$f" > "/$f.psf-rollback" && mv -f "/$f.psf-rollback" "/$f" && chown "$own" "/$f" && chmod "$mode" "/$f"
      echo "  restored  /$f"
    else
      rm -f "/$f" && echo "  removed   /$f (it did not exist before)"
    fi
    n=$((n + 1))
  done
  snapshot --quiet "rollback of $id"
  echo "$n file(s) put back as they were before $id. Undo this rollback: sudo psf rollback $(g rev-parse --short HEAD)"
  case " ${files[*]} " in *" etc/nginx/"*) echo "nginx files changed: sudo nginx -t && sudo systemctl reload nginx" ;; esac
  case " ${files[*]} " in *" opt/apps/psf-site/"*) echo "website files changed: sudo psf restart all (or sudo psf deploy --all for front-end code)" ;; esac
}

case "${1:-}" in
  snapshot) shift; snapshot "$@" ;;
  log) shift; log_ "$@" ;;
  show) shift; show "$@" ;;
  rollback) shift; rollback "$@" ;;
  *) sed -n '2,16p' "$0"; exit 2 ;;
esac
