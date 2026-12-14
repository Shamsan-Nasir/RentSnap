#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
require_live
if [[ -f "$ROOT/releases/pending.env" && ( "${1:-}" == status || "${1:-}" == logs || "${1:-}" == health ) ]]; then export TAGS_FILE="$ROOT/releases/pending.env"; fi
case "${1:-}" in
 status) compose ps;;
 logs) case "${2:-}" in backend|frontend|postgres) compose logs --tail 100 -f "$2";; *) die "Specify backend, frontend or postgres";; esac;;
 health) bash "$ROOT/scripts/health-check.sh";;
 backup) bash "$ROOT/scripts/backup.sh";;
 schedule-backups)
   lock
   [[ -f "$ROOT/compose/image-tags.env" && ! -f "$ROOT/releases/pending.env" ]] || die "Complete a successful deployment first"
   command -v crontab >/dev/null || die "Ask admin to enable user cron"
   command -v logger >/dev/null || die "Missing logger"
   tmp="$(mktemp)"; err="$(mktemp)"; trap 'rm -f -- "$tmp" "$err"' EXIT
   # Preserve all existing user cron entries; never edit system crontab.
   if ! LC_ALL=C crontab -l > "$tmp" 2>"$err"; then
     grep -qi "no crontab" "$err" || die "Cannot safely read existing crontab"
   fi
   if grep -Fq '# rentsnap-nightly-backup' "$tmp"; then log "Backup schedule already installed"; exit 0; fi
   printf '\n30 2 * * * PATH=/usr/local/bin:/usr/bin:/bin /bin/bash -o pipefail -c "/bin/bash /opt/rentsnap/scripts/backup.sh 2>&1 | logger -t rentsnap-backup" # rentsnap-nightly-backup\n' >> "$tmp"
   crontab "$tmp"
   log "Nightly backup scheduled at 02:30 server local time"
   ;;
 restore-test) bash "$ROOT/scripts/restore-test.sh" "${2:-}";;
 releases) ls -lt "$ROOT/releases";;
 restart) lock; [[ ! -f "$ROOT/releases/pending.env" ]] || die "Resolve pending release first"; case "${2:-}" in backend|frontend) compose restart "$2";; *) die "Specify backend or frontend";; esac;;
 rollback) bash "$ROOT/scripts/rollback.sh" "${2:-}" "${3:-previous.env}";;
 disk) df -h "$ROOT"; du -sh "$ROOT/backups" "$ROOT/releases";;
 *) die "Commands: status logs health backup schedule-backups restore-test releases restart rollback disk";;
esac
