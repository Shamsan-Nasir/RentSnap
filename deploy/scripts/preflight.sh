#!/usr/bin/env bash
source "$(dirname "$0")/common.sh"
for cmd in docker nginx certbot curl ss flock openssl python3 gpg; do command -v "$cmd" >/dev/null || die "Missing $cmd: ask infrastructure administrator to install it"; done
python3 -c 'import sys; sys.exit(sys.version_info < (3,9))' || die "Python 3.9+ required for release tooling"
docker info >/dev/null || die "Docker access unavailable"
docker compose version
uname -sm; df -h "$DEPLOY_ROOT" 2>/dev/null || df -h /opt
free -h; nproc; id
[[ "$(uname -m)" == x86_64 ]] || die "CI currently builds linux/amd64; administrator must approve a compatible build target"
docker compose ls
# Always inspect Docker published ports, including NAT-only publications.
python3 - "$FRONTEND_HOST_PORT" "$BACKEND_HOST_PORT" <<'PY'
import json,subprocess,sys
ids=subprocess.check_output(['docker','ps','-q'],text=True).split()
containers=json.loads(subprocess.check_output(['docker','inspect',*ids])) if ids else []
expected={sys.argv[1]:('frontend','3000/tcp'),sys.argv[2]:('backend','8000/tcp')}
for port,(service,internal) in expected.items():
 matches=[]
 for c in containers:
  for key,bindings in c['NetworkSettings']['Ports'].items():
   for b in bindings or []:
    if b['HostPort']==port:
     labels=c['Config'].get('Labels') or {}
     matches.append((labels.get('com.docker.compose.project'),labels.get('com.docker.compose.service'),key,b['HostIp']))
 own=[('rentsnap',service,internal,'127.0.0.1')]
 if matches and matches!=own: sys.exit(f'Port {port}: conflicting Docker binding')
 listeners=subprocess.check_output(['ss','-H','-ltn','sport = :'+port],text=True).splitlines()
 if listeners and (matches!=own or any(x.split()[3]!='127.0.0.1:'+port for x in listeners)): sys.exit(f'Port {port}: conflicting host listener')
 print(f'Port {port}: '+('existing RentSnap service' if matches else 'available'))
PY
if [[ -e "$DEPLOY_ROOT" ]]; then
  [[ -d "$DEPLOY_ROOT" && ! -L "$DEPLOY_ROOT" && -w "$DEPLOY_ROOT" ]] || die "Existing project root is not writable or is a symlink"
fi
getent ahosts "$DOMAIN" || log "DNS not resolved yet; complete before SSL"
log "Preflight complete. Administrator must inspect sudo nginx -T for duplicate server_name and verify memory/disk capacity."
