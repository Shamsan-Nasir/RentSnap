#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
require_live
lock
[[ "${1:-}" == --schema-compatible ]] || die "Administrator must verify old application is compatible with current schema; pass --schema-compatible"
target="$ROOT/releases/${2:-previous.env}"
[[ "${2:-previous.env}" =~ ^(previous|failed-previous)\.env$ ]] || die "Invalid rollback target"
validate_tags "$target"
validate_runtime
fingerprint="${target%.env}.config.sha256"
[[ -f "$fingerprint" && "$(cat "$fingerprint")" == "$(config_fingerprint)" ]] || die "Previous deployment configuration differs or is unavailable; administrator must restore reviewed matching config before rollback"
export TAGS_FILE="$target"
compose config --quiet
compose pull backend frontend
compose up -d --no-deps --wait --wait-timeout 240 backend frontend
bash "$ROOT/scripts/health-check.sh"
cp "$target" "$ROOT/compose/image-tags.env.new"
mv "$ROOT/compose/image-tags.env.new" "$ROOT/compose/image-tags.env"
config_fingerprint > "$ROOT/releases/active.config.sha256"
rm -f -- "$ROOT/releases/pending.env" "$ROOT/releases/failed-previous.env" "$ROOT/releases/failed-previous.config.sha256"
cp "$ROOT/compose/image-tags.env" "$ROOT/releases/$(date -u +%Y%m%dT%H%M%SZ)-rollback.env"
log "Application rollback complete; database was not reverted"
