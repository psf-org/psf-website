#!/usr/bin/env bash
# Empty test or old records (GUIDE-022: "commands to truncate mails, sms, news, feedback"). Laptop or server
# (server: sudo psf app bash tools/clear_data.sh …: never "start" on the server). Reads the database addresses from api/.env.
#
#   bash tools/clear_data.sh                    # counts only, changes nothing
#   bash tools/clear_data.sh sms --apply        # SMS campaigns and their recipient lists          (psf_accounts)
#   bash tools/clear_data.sh mails --apply      # Inbox: contact messages, suggestions, complaints  (psf_apex)
#   bash tools/clear_data.sh feedback --apply   # Inbox: testimonials/feedback + assistant questions (psf_apex)
#   bash tools/clear_data.sh news --apply       # ALL articles (news, press releases …)            (psf_apex)
#   bash tools/clear_data.sh views --apply      # page-view statistics                              (psf_apex)
#   bash tools/clear_data.sh logs --apply       # audit log, login attempts, user activity          (psf_accounts)
#   bash tools/clear_data.sh start --apply      # fresh start on the LAPTOP: logs + sms + mails + feedback + views
#                                               # (keeps staff, content, articles, galleries, events, settings)
#   several at once: bash tools/clear_data.sh sms mails feedback --apply
#
# Before deleting, a backup of the affected tables goes to ~/psf-private/backups/clear-<what>-<date>.sql (600).
# Restore one: psql "<database url>" -f ~/psf-private/backups/clear-sms-….sql
set -euo pipefail
cd "$(dirname "$0")/.."
APPLY=0; WHAT=()
for a in "$@"; do case "$a" in --apply) APPLY=1 ;; sms|mails|feedback|news|views|logs) WHAT+=("$a") ;; start) WHAT+=(logs sms mails feedback views) ;; *) sed -n 2,18p "$0"; exit 2 ;; esac; done
url(){ grep -E "^$1=" api/.env | head -1 | cut -d= -f2- | sed -E 's/^"//; s/"$//; s/^postgresql\+[a-z0-9]+:/postgresql:/'; }
ACC=$(url DATABASE_URL); APX=$(url APEX_DATABASE_URL)
[ -n "$ACC" ] && [ -n "$APX" ] || { echo "DATABASE_URL / APEX_DATABASE_URL not found in api/.env"; exit 1; }
declare -A DB=( [logs]=ACC [sms]=ACC [mails]=APX [feedback]=APX [news]=APX [views]=APX )
declare -A TABLES=( [logs]="audit_logs login_attempts user_activity" [sms]="sms_campaign_recipients sms_campaigns" [mails]="inbox_messages" [feedback]="inbox_messages ai_inquiries"
                    [news]="articles" [views]="page_views" )
declare -A COUNT=(
  [logs]="SELECT (SELECT count(*) FROM audit_logs) || ' audit entries, ' || (SELECT count(*) FROM login_attempts) || ' login attempts, ' || (SELECT count(*) FROM user_activity) || ' activity rows'"
  [sms]="SELECT (SELECT count(*) FROM sms_campaigns) || ' campaigns, ' || (SELECT count(*) FROM sms_campaign_recipients) || ' recipients'"
  [mails]="SELECT count(*) || ' messages (contact, suggestion, complaint)' FROM inbox_messages WHERE category IN ('contact','suggestion','complaint')"
  [feedback]="SELECT (SELECT count(*) FROM inbox_messages WHERE category IN ('testimonial','ai_query')) || ' feedback/testimonials, ' || (SELECT count(*) FROM ai_inquiries) || ' assistant questions'"
  [news]="SELECT count(*) || ' articles (' || count(*) FILTER (WHERE status='published') || ' published)' FROM articles"
  [views]="SELECT count(*) || ' page views' FROM page_views" )
declare -A DELETE=(
  [logs]="DELETE FROM audit_logs; DELETE FROM login_attempts; DELETE FROM user_activity;"
  [sms]="DELETE FROM sms_campaign_recipients; DELETE FROM sms_campaigns;"
  [mails]="DELETE FROM inbox_messages WHERE category IN ('contact','suggestion','complaint');"
  [feedback]="DELETE FROM inbox_messages WHERE category IN ('testimonial','ai_query'); DELETE FROM ai_inquiries;"
  [news]="DELETE FROM articles;"
  [views]="DELETE FROM page_views;" )
[ ${#WHAT[@]} -gt 0 ] || WHAT=(logs sms mails feedback news views)
for w in "${WHAT[@]}"; do
  u=${!DB[$w]}
  printf '%-9s %s\n' "$w" "$(psql "$u" -Atc "${COUNT[$w]}")"
done
[ "$APPLY" = 1 ] || { echo; echo "Counts only. Add --apply (and name what to clear) to delete."; exit 0; }
read -r -p "Delete the records above for: ${WHAT[*]}? Type DELETE to confirm: " ok
[ "$ok" = DELETE ] || { echo "Nothing deleted."; exit 1; }
mkdir -p "$HOME/psf-private/backups"; chmod 700 "$HOME/psf-private" "$HOME/psf-private/backups"
for w in "${WHAT[@]}"; do
  u=${!DB[$w]}; f="$HOME/psf-private/backups/clear-$w-$(date +%Y%m%d-%H%M%S).sql"
  (umask 077; pg_dump "$u" --data-only $(printf -- '-t %s ' ${TABLES[$w]}) -f "$f")
  psql "$u" -v ON_ERROR_STOP=1 -q -c "BEGIN; ${DELETE[$w]} COMMIT;"
  echo "$w cleared (backup: $f)"
done
