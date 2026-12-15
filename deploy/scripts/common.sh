#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
log(){ printf '[rentsnap] %s\n' "$*" >&2; }
die(){ log "$*"; exit 1; }
# Parse plain KEY=value data; never execute configuration.
load_project(){
  local line key value
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" || "$line" == \#* ]] && continue
    [[ "$line" =~ ^([A-Z_]+)=(.*)$ ]] || die "Invalid project config"
    key="${BASH_REMATCH[1]}"; value="${BASH_REMATCH[2]}"
    case "$key" in
      PROJECT_NAME|DEPLOY_ROOT|DOMAIN|COMPOSE_PROJECT_NAME|BACKEND_HOST_PORT|FRONTEND_HOST_PORT|BACKEND_CONTAINER_PORT|FRONTEND_CONTAINER_PORT|POSTGRES_DB|POSTGRES_USER|APP_DB_USER|POSTGRES_HOST|POSTGRES_PORT|BACKUP_RETENTION_DAYS|BACKEND_HEALTH_PATH|FRONTEND_HEALTH_PATH|PROXY_HEALTH_PATH) printf -v "$key" '%s' "$value"; export "$key";;
      *) die "Unexpected project key";;
    esac
  done < "$ROOT/config/project.env"
  [[ "$PROJECT_NAME:$DEPLOY_ROOT:$COMPOSE_PROJECT_NAME:$BACKEND_HOST_PORT:$FRONTEND_HOST_PORT:$BACKEND_CONTAINER_PORT:$FRONTEND_CONTAINER_PORT" == rentsnap:/opt/rentsnap:rentsnap:8031:3031:8000:3000 ]] || die "Unexpected project allocation"
  [[ "$DOMAIN" == rentsnap.getlogicgate.com && "$POSTGRES_HOST:$POSTGRES_PORT" == postgres:5432 && "$POSTGRES_DB:$POSTGRES_USER:$APP_DB_USER" == rentsnap:rentsnap_admin:rentsnap_user ]] || die "Unexpected network configuration"
  [[ "$BACKUP_RETENTION_DAYS" =~ ^[0-9]+$ && "$BACKUP_RETENTION_DAYS" -ge 1 && "$BACKUP_RETENTION_DAYS" -le 365 ]] || die "Invalid backup retention"
}
load_project
compose(){ env -u BACKEND_IMAGE -u FRONTEND_IMAGE docker compose --project-name rentsnap --env-file "$ROOT/config/project.env" --env-file "${TAGS_FILE:-$ROOT/compose/image-tags.env}" -f "$ROOT/compose/docker-compose.prod.yml" "$@"; }
validate_deploy_root() {
    [[ -d "$DEPLOY_ROOT" && -w "$DEPLOY_ROOT" ]] \
        || die "Project root missing or not writable"

    [[ "$(realpath -e "$DEPLOY_ROOT")" == "/srv/rentsnap/project" ]] \
        || die "Unexpected physical deployment directory"
}

require_live() {
    validate_deploy_root

    [[ "$(realpath -e "$ROOT")" == "$(realpath -e "$DEPLOY_ROOT")" ]] \
        || die "Run installed scripts under $DEPLOY_ROOT"
}
lock(){ exec 9>"$ROOT/deploy.lock"; flock -n 9 || die "Another RentSnap operation is active"; }
validate_tags(){
  local f="$1"
  [[ -f "$f" ]] || die "Missing image tags"
  python3 - "$f" <<'PY'
import re,sys
lines=open(sys.argv[1]).read().splitlines()
if len(lines)!=2: sys.exit("Expected exactly two image references")
for k,repo in [('BACKEND_IMAGE','rentsnap-backend'),('FRONTEND_IMAGE','rentsnap-frontend')]:
    matches=[x for x in lines if x.startswith(k+'=')]
    if len(matches)!=1 or not re.fullmatch(k+r'=[a-z0-9][a-z0-9_-]*/'+repo+r'(?::[a-f0-9]{40}|@sha256:[a-f0-9]{64})',matches[0]): sys.exit("Invalid image reference")
PY
}
http200(){ local url="$1"; shift; [[ "$(curl -sS --max-time 25 -o /dev/null -w '%{http_code}' "$@" "$url")" == 200 ]]; }

validate_runtime(){
  python3 - "$ROOT" "$DOMAIN" <<'PY'
from pathlib import Path
import sys, re, stat
root=Path(sys.argv[1]); domain=sys.argv[2]
def fail(message): sys.exit("Runtime configuration: "+message)
def load(name):
 p=root/'env'/name
 if not p.is_file() or p.is_symlink(): fail("Missing/unsafe "+name)
 if stat.S_IMODE(p.stat().st_mode)&0o077: fail(name+" must not be group/world readable")
 data={}
 for line in p.read_text().splitlines():
  line=line.strip()
  if not line or line.startswith('#'): continue
  if '=' not in line: fail("Invalid entry in "+name)
  key,val=line.split('=',1); key=key.strip(); val=val.strip()
  if not re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*',key) or key in data: fail("Invalid/duplicate variable in "+name)
  if len(val)>1 and val[0]==val[-1] and val[0] in "'\"": val=val[1:-1]
  data[key]=val
 return data
b=load('backend.env'); p=load('postgres.env'); f=load('frontend.env')
def expect(d,k,v):
 if d.get(k,'')!=v: fail("Unexpected or missing "+k)
def flag(d,k,v):
 if d.get(k,'').lower()!=v: fail("Unexpected or missing "+k)
for k,v in {'APP_ENV':'production','DB_ENGINE':'postgresql','DB_HOST':'postgres','DB_PORT':'5432','DB_NAME':'rentsnap','DB_USER':'rentsnap_user','FRONTEND_URL':'https://'+domain}.items(): expect(b,k,v)
for k,v in {'DEBUG':'false','USE_REDIS':'false','SECURE_SSL_REDIRECT':'true','TRUST_PROXY_HTTPS':'true','SESSION_COOKIE_SECURE':'true','CSRF_COOKIE_SECURE':'true'}.items(): flag(b,k,v)
for k,v in {'POSTGRES_DB':'rentsnap','POSTGRES_USER':'rentsnap_admin','APP_DB_USER':'rentsnap_user'}.items(): expect(p,k,v)
expect(f,'DJANGO_API_URL','http://backend:8000'); flag(f,'DJANGO_PROXY_HTTPS','true')
hosts={x.strip() for x in b.get('ALLOWED_HOSTS','').split(',')}
if not {domain,'backend','127.0.0.1'}.issubset(hosts) or '*' in hosts: fail("ALLOWED_HOSTS")
if b.get('DATABASE_URL'): fail("DATABASE_URL would override the isolated PostgreSQL service")
if len(b.get('SECRET_KEY',''))<50 or b['SECRET_KEY'].startswith(('GENERATE','django-insecure-')): fail("Generate SECRET_KEY")
for k in ['APP_DB_PASSWORD','POSTGRES_PASSWORD']:
 if len(p.get(k,''))<24 or p[k].startswith('GENERATE'): fail("Generate "+k)
if p['APP_DB_PASSWORD']==p['POSTGRES_PASSWORD'] or b.get('DB_PASSWORD')!=p['APP_DB_PASSWORD']: fail("Database credential consistency")
key=root/'env'/'backup.key'
if not key.is_file() or key.is_symlink() or stat.S_IMODE(key.stat().st_mode)&0o077 or len(key.read_text().strip())<32: fail("Missing/unsafe backup.key")
print("Runtime configuration validated (secrets not shown)")
PY
}
config_fingerprint(){
  (cd "$ROOT"; sha256sum config/project.env compose/docker-compose.prod.yml nginx/rentsnap.conf postgres/init-app-role.sh | sha256sum | cut -d ' ' -f1)
}

resolve_images(){
  python3 - "$1" <<'PY'
import json,subprocess,sys
for line in open(sys.argv[1]).read().splitlines():
    key,ref=line.split('=',1)
    if '@sha256:' in ref:
        print(line); continue
    repo=ref.rsplit(':',1)[0]
    digests=json.loads(subprocess.check_output(['docker','image','inspect','--format','{{json .RepoDigests}}',ref],text=True))
    matches=[d for d in (digests or []) if d.split('@')[0].removeprefix('docker.io/').removeprefix('index.docker.io/')==repo]
    if len(matches)!=1: sys.exit("Could not determine one immutable registry digest for "+repo)
    print(key+'='+repo+'@'+matches[0].split('@')[1])
PY
}
