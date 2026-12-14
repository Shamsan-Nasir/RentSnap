#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
require_live
lock
[[ $# == 1 && "$1" =~ ^[0-9TZ-]+\.tar\.gpg$ ]] || die "Usage: restore-test.sh BACKUP_FILENAME"
tmp="$(mktemp -d "$ROOT/backups/.restore.XXXXXX")"
db="rentsnap_restore_$(date +%s)_$$"
created=false
cleanup(){ if [[ "$created" == true ]]; then compose exec -T postgres dropdb -U "$POSTGRES_USER" "$db" || log "Temporary database cleanup failed: $db"; fi; rm -rf -- "$tmp"; }
trap cleanup EXIT
gpg --batch --pinentry-mode loopback --passphrase-file "$ROOT/env/backup.key" --decrypt "$ROOT/backups/$1" | tar -x -C "$tmp" database.dump media.tar image-tags.env
tar -tf "$tmp/media.tar" >/dev/null
compose exec -T postgres createdb -U "$POSTGRES_USER" "$db"
created=true
compose exec -T postgres pg_restore --exit-on-error --no-owner -U "$POSTGRES_USER" -d "$db" < "$tmp/database.dump"
compose exec -T postgres psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$db" -c 'SELECT count(*) FROM django_migrations;'
log "Isolated restoration verified"
