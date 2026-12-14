#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
require_live
if [[ "${1:-}" != --locked ]]; then
  lock
  [[ ! -f "$ROOT/releases/pending.env" ]] || die "Resolve pending release or take an administrator-reviewed emergency backup"
fi
validate_runtime
command -v gpg >/dev/null || die "Install gpg for encrypted backups"
[[ -s "$ROOT/env/backup.key" ]] || die "Missing backup encryption key"
stamp="$(date -u +%Y%m%dT%H%M%SZ)-$$"
tmp="$(mktemp -d "$ROOT/backups/.tmp.XXXXXX")"
trap 'rm -rf -- "$tmp"' EXIT
compose exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$tmp/database.dump"
compose exec -T postgres pg_restore --list < "$tmp/database.dump" >/dev/null
# Stream media from the application image, as its non-root user.
compose run --rm --no-deps -T backend tar -C /app/media -cf - . > "$tmp/media.tar"
tar -tf "$tmp/media.tar" >/dev/null
cp "${TAGS_FILE:-$ROOT/compose/image-tags.env}" "$tmp/image-tags.env"
tar -C "$tmp" -cf - database.dump media.tar image-tags.env | gpg --batch --yes --pinentry-mode loopback --passphrase-file "$ROOT/env/backup.key" --symmetric --cipher-algo AES256 -o "$tmp/backup.gpg"
gpg --batch --pinentry-mode loopback --passphrase-file "$ROOT/env/backup.key" --decrypt "$tmp/backup.gpg" | tar -tf - >/dev/null
mv "$tmp/backup.gpg" "$ROOT/backups/$stamp.tar.gpg"
find "$ROOT/backups" -maxdepth 1 -type f -name '*.tar.gpg' -mtime "+$BACKUP_RETENTION_DAYS" -delete
log "Encrypted backup saved: $stamp.tar.gpg"
