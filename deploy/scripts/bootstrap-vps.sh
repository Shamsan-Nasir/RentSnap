#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
IN_PLACE=false
[[ $# -le 1 && ( $# == 0 || "$1" == --install-nginx ) ]] || die "Usage: bootstrap-vps.sh [--install-nginx]"
[[ "$(id -u)" != 0 ]] || die "Run as deployment user with authorized sudo for directory creation only"
bash "$ROOT/scripts/preflight.sh"
# Administrator must authorize ownership of this exact project directory.
# The administrator has already provisioned the approved symlink and target.
validate_deploy_root
if [[ "$ROOT" == "$(realpath -e "$DEPLOY_ROOT")" ]]; then
  IN_PLACE=true
fi
for d in config compose env scripts nginx postgres docs data backups logs releases incoming data/postgres data/media; do
  [[ ! -L "$DEPLOY_ROOT/$d" ]] || die "Unsafe symlink in project directory: $d"
done
mkdir -p "$DEPLOY_ROOT"/{config,compose,env,scripts,nginx,postgres,docs,data,backups,logs,releases,incoming}
exec 9>"$DEPLOY_ROOT/deploy.lock"; flock -n 9 || die "RentSnap deployment is locked"
chmod 700 "$DEPLOY_ROOT"/{env,backups,releases,incoming}
if [[ "$IN_PLACE" == false ]]; then
  for d in config compose scripts nginx postgres docs; do
    cp -rn "$ROOT/$d/." "$DEPLOY_ROOT/$d/"
  done
  cp -n "$ROOT/README.md" "$DEPLOY_ROOT/README.md"
else
  log "Deployment files already installed; skipping copy"
fi
chmod 750 "$DEPLOY_ROOT"/scripts/*.sh
chmod 755 "$DEPLOY_ROOT"/postgres/init-app-role.sh
# Refuse partial environment state rather than silently changing a database password.
b="$DEPLOY_ROOT/env/backend.env"; p="$DEPLOY_ROOT/env/postgres.env"
if [[ ! -e "$b" && ! -e "$p" ]]; then
  [[ ! -e "$DEPLOY_ROOT/data/postgres" ]] || die "Existing PostgreSQL directory requires original credentials and administrator review"
  password="$(openssl rand -hex 32)"; admin_password="$(openssl rand -hex 32)"; secret="$(openssl rand -hex 48)"
  sed -e "s/^SECRET_KEY=GENERATE_ON_VPS$/SECRET_KEY=$secret/" -e "s/^DB_PASSWORD=GENERATE_ON_VPS$/DB_PASSWORD=$password/" "$ROOT/env/backend.env.example" > "$b"
  sed -e "s/^POSTGRES_PASSWORD=GENERATE_ADMIN_ON_VPS$/POSTGRES_PASSWORD=$admin_password/" -e "s/^APP_DB_PASSWORD=GENERATE_APP_ON_VPS$/APP_DB_PASSWORD=$password/" "$ROOT/env/postgres.env.example" > "$p"
elif [[ ! -f "$b" || ! -f "$p" ]]; then die "Partial environment state; recover original credentials"; fi
cp -n "$ROOT/env/frontend.env.example" "$DEPLOY_ROOT/env/frontend.env"
chmod 600 "$DEPLOY_ROOT"/env/*.env
if [[ ! -d "$DEPLOY_ROOT/data/postgres" ]]; then mkdir -m 700 "$DEPLOY_ROOT/data/postgres"; fi
if [[ ! -d "$DEPLOY_ROOT/data/media" ]]; then
  mkdir "$DEPLOY_ROOT/data/media"
  sudo chown 1001:1001 "$DEPLOY_ROOT/data/media"
  sudo chmod 750 "$DEPLOY_ROOT/data/media"
fi
# Encryption key is independent of the application key; preserve on reruns.
if [[ ! -e "$DEPLOY_ROOT/env/backup.key" ]]; then
  if find "$DEPLOY_ROOT/backups" -maxdepth 1 -type f -name '*.tar.gpg' -print -quit | grep -q .; then die "Existing encrypted backup found; recover its original key"; fi
  openssl rand -hex 32 > "$DEPLOY_ROOT/env/backup.key"
fi
chmod 600 "$DEPLOY_ROOT/env/backup.key"
bash -c 'source "$1"; validate_runtime' bash "$DEPLOY_ROOT/scripts/common.sh"
if [[ "${1:-}" == --install-nginx ]]; then
  # Explicit administrator approval is required; Debian/Ubuntu sites-enabled layout only.
  site=/etc/nginx/sites-available/rentsnap.conf
  enabled=/etc/nginx/sites-enabled/rentsnap.conf
  [[ -d /etc/nginx/sites-available && -d /etc/nginx/sites-enabled ]] || die "Ask admin to install vhost in existing Nginx include layout"
  sudo nginx -t
  # Never replace a site that may already contain Certbot changes.
  if sudo test -e "$site" || sudo test -L "$site" || sudo test -e "$enabled" || sudo test -L "$enabled"; then
    log "RentSnap site already exists; no changes made. Administrator must verify its routing."
  else
  if sudo nginx -T 2>&1 | grep -E "^[[:space:]]*server_name[[:space:]].*rentsnap\.getlogicgate\.com([[:space:];]|$)" >/dev/null; then die "Domain already occurs in another Nginx virtual host"; fi
  sudo install -m 644 "$DEPLOY_ROOT/nginx/rentsnap.conf" "$site"
  if ! sudo ln -s "$site" "$enabled"; then sudo rm -- "$site"; die "Could not enable site"; fi
  if ! sudo nginx -t; then sudo rm -- "$enabled" "$site"; die "Nginx validation failed; newly installed site removed"; fi
  if ! sudo systemctl reload nginx; then sudo rm -- "$enabled" "$site"; sudo nginx -t; sudo systemctl reload nginx; die "Nginx reload failed; restored prior configuration"; fi
  fi
fi
log "Local installation prepared. If Nginx is not installed for RentSnap, administrator must install project vhost and run setup-ssl.sh; see README."
log "Configure registry pull login, back up encryption key offsite, and install project cron after first deployment."
