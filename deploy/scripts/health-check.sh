#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
require_live
compose exec -T postgres pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"
http200 "http://127.0.0.1:$BACKEND_HOST_PORT$BACKEND_HEALTH_PATH" -H "Host: $DOMAIN" -H 'X-Forwarded-Proto: https' || die "Backend readiness failed"
http200 "http://127.0.0.1:$FRONTEND_HOST_PORT$FRONTEND_HEALTH_PATH" || die "Frontend readiness failed"
http200 "http://127.0.0.1:$FRONTEND_HOST_PORT$PROXY_HEALTH_PATH" || die "Frontend API proxy failed"
if [[ "${1:-}" != --internal-only ]]; then
  for path in "$FRONTEND_HEALTH_PATH" "$BACKEND_HEALTH_PATH" "$PROXY_HEALTH_PATH"; do
    http200 "https://$DOMAIN$path" || die "Public HTTPS check failed: $path"
  done
fi
log "Health checks passed"
