#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
require_live
lock
[[ $# == 1 && "$1" =~ ^[a-f0-9]{40}$ ]] || die "Usage: deploy.sh COMMIT_SHA"
sha="$1"; incoming="$ROOT/incoming/$sha"; tagfile="$incoming/image-tags.env"
validate_tags "$tagfile"
[[ "$(grep -c ":$sha$" "$tagfile")" == 2 ]] || die "Both incoming tags must match requested commit SHA"
validate_runtime
[[ -f "$incoming/deploy/config/project.env" ]] || die "Missing staged configuration"
# Do not silently overwrite running infrastructure or Certbot configuration.
for dir in config compose scripts nginx postgres; do
  diff -qr --exclude=image-tags.env "$ROOT/$dir" "$incoming/deploy/$dir" >/dev/null || die "Infrastructure differs ($dir); review/install separately before deployment"
done
active="$ROOT/compose/image-tags.env"
pending="$ROOT/releases/pending.env"
if [[ -f "$active" ]]; then validate_tags "$active"; fi
export TAGS_FILE="$tagfile"
compose config --quiet
compose pull backend frontend
candidate="$incoming/immutable-images.env"
resolve_images "$tagfile" > "$candidate.new"
validate_tags "$candidate.new"
mv "$candidate.new" "$candidate"
if [[ -f "$pending" ]] && ! cmp -s "$pending" "$candidate"; then
  die "An earlier release is unresolved. Retry same immutable release or obtain administrator recovery approval."
fi
export TAGS_FILE="$candidate"
compose up -d --wait --wait-timeout 180 postgres
# Even on first or interrupted deployment, protect any existing DB and media.
if [[ -f "$active" ]]; then
  # Pull previous backend for media backup if not locally available.
  TAGS_FILE="$active" bash "$ROOT/scripts/backup.sh" --locked
else
  TAGS_FILE="$candidate" bash "$ROOT/scripts/backup.sh" --locked
fi
compose run --rm --no-deps -T backend python manage.py check
compose run --rm --no-deps -T backend python manage.py makemigrations --check --dry-run
if [[ -f "$active" ]] && ! cmp -s "$active" "$candidate"; then
  cp "$active" "$ROOT/releases/failed-previous.env"
  if [[ -f "$ROOT/releases/active.config.sha256" ]]; then cp "$ROOT/releases/active.config.sha256" "$ROOT/releases/failed-previous.config.sha256"; fi
fi
cp "$candidate" "$pending.new"; mv "$pending.new" "$pending"
# From here the database may change. A failure leaves pending marker and old accepted reference.
if ! compose run --rm --no-deps -T backend python manage.py migrate --noinput; then
  die "Migration failed; inspect schema and backup before retrying. Pending release retained."
fi
if compose up -d --no-deps --wait --wait-timeout 240 backend frontend && bash "$ROOT/scripts/health-check.sh"; then
  if [[ -f "$active" ]] && ! cmp -s "$active" "$candidate"; then
    cp "$active" "$ROOT/releases/previous.env"
    if [[ -f "$ROOT/releases/active.config.sha256" ]]; then cp "$ROOT/releases/active.config.sha256" "$ROOT/releases/previous.config.sha256"; fi
  fi
  release="$ROOT/releases/$(date -u +%Y%m%dT%H%M%SZ)-$sha"
  cp "$candidate" "$release.env"
  config_fingerprint > "$release.config.sha256"
  tar -C "$ROOT" -czf "$release.config.tar.gz" config/project.env compose/docker-compose.prod.yml nginx/rentsnap.conf postgres/init-app-role.sh
  cp "$candidate" "$active.new"; mv "$active.new" "$active"
  cp "$release.config.sha256" "$ROOT/releases/active.config.sha256"
  rm -f -- "$pending" "$ROOT/releases/failed-previous.env" "$ROOT/releases/failed-previous.config.sha256"
  find "$ROOT/releases" -maxdepth 1 -type f \( -name '20*.env' -o -name '20*.config.sha256' -o -name '20*.config.tar.gz' \) -mtime +30 -delete
  # Remove only old SHA-named incoming staging directories. No global image pruning.
  find "$ROOT/incoming" -mindepth 1 -maxdepth 1 -type d -name '[a-f0-9]*' -mtime +30 -print0 |
    while IFS= read -r -d '' d; do if [[ "$(basename "$d")" =~ ^[a-f0-9]{40}$ ]]; then rm -rf -- "$d"; fi; done
  log "Release accepted: $sha"
else
  die "Candidate failed. Database may have changed; pending release retained. Inspect logs and use explicit schema-compatible rollback or retry same SHA."
fi
