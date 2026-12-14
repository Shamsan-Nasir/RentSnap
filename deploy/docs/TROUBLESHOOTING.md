# RentSnap troubleshooting

Stop at a failed critical check. All VPS operations use `/opt/rentsnap` and current project scripts; never reset firewall, prune global Docker objects, run down -v on production or overwrite unrelated Nginx sites.

| Symptom | Likely cause | Safe diagnostic / resolution |
|---|---|---|
| Docker daemon unreachable (Windows) | Docker Desktop not running | `docker info`; start Docker Desktop Linux engine |
| COPY file not found | Wrong case/context | `docker build ... ./Backend` or `./Frontend`; inspect requirements-docker.txt/entrypoint and package lock |
| Huge build context | Wrong-case .dockerIgnore, local venv/cache | Rename correctly; rebuild; check .dockerignore; never copy actual env/db |
| pip/npm install failed | Pin or lock incompatibility/network/native package | Inspect build logs, verify approved dependency versions and lockfile; no random downgrades |
| `.next/standalone` missing | next config | Ensure standalone output; `npm run build` |
| Docker Hub unauthorized | Incorrect namespace/token | Verify private repository access; re-login with scoped token via stdin; no printing tokens |
| Pull failed | Registry outage/missing digest/tag | Check Actions publish and registry retention; do not substitute latest |
| SSH no route to host | Jump cannot reach private target | `ssh rentsnap-vps`, `ssh -v rentsnap`; ask admin to verify routes/forwarding; don't alter host networking |
| SSH permission denied | Key/user not authorized | Verify username and public key authorization; never send private key to admin |
| SSH host key verification failed | Missing/changed host key | Independently verify fingerprint; update known_hosts only after approval |
| Port conflict | Another app/listener | `bash scripts/preflight.sh`; stop and report, do not kill other app/change fixed ports |
| Backend fails startup | missing env/deps/migrations | `bash scripts/manage.sh logs backend`; runtime validator; inspect pending release |
| PostgreSQL not healthy | DB init/data permissions | `bash scripts/manage.sh logs postgres`; inspect approved volume ownership; don't delete data |
| DB connection/auth failure | DB_HOST/password mismatch | `bash -c 'source scripts/common.sh; validate_runtime'`; confirm existing role/password rotation with admin |
| Migration failure | schema/data or code issue | review CI/test logs, pending release, backup; no automatic downgrade |
| Frontend unhealthy | /dashboard error or startup fail | `bash scripts/manage.sh logs frontend`; `/` redirect expected, /dashboard must return 200 |
| Proxy API 502 | Wrong DJANGO_API_URL or Django redirect | `curl -i http://127.0.0.1:3031/api/backend/health`; check backend logs, runtime `http://backend:8000`, trusted HTTPS |
| Nginx 502 | backend/frontend unavailable | `bash scripts/manage.sh status`; `sudo nginx -t`; direct loopback health checks |
| Nginx 504 | slow upstream/DB | logs, `docker stats`, DB health; investigate request/query load before increasing timeouts |
| CORS/CSRF | wrong origin or secure cookie | same-origin proxy expected; approved origins exact scheme/domain; no wildcard CORS |
| Auth refresh errors | JWT settings/client | test login and refresh; do not rotate secret keys or disable authentication casually |
| HTTPS redirect loop | proxy forwarded proto | confirm Nginx overwrites X-Forwarded-Proto and frontend controlled flag; don't disable TLS |
| Wrong Swagger link | build-time env | production `NEXT_PUBLIC_SWAGGER_URL=/api/schema/swagger-ui/`; rebuild frontend |
| DNS failure | wrong A/AAAA/ingress | `nslookup rentsnap.getlogicgate.com`, check admin's actual web ingress (not assumed jump host) |
| Certbot failure | DNS or HTTP challenge routing | admin checks external 80/443 and certificate logs; no TLS verification bypass |
| Static assets/admin CSS | collectstatic/WhiteNoise | inspect backend startup logs; check `/static/admin/css/base.css`; retain source static files |
| Media 404 | no public media route | current code has no file fields; if uploads introduced, design authenticated serving and persistence |
| Background task failure | none deployed | Redis/Celery not required by current source; do not add arbitrary workers |
| Disk low | accumulated images/backups | `bash scripts/manage.sh disk`, `docker system df`; admin reviews project-owned resources only |
| Config drift | staged vs installed infra differ | diff approved nonsecret files, admin installs reviewed config under lock, validate and retry |
| CI scan failure | vulnerability/secret | inspect report, remediate affected dependency; do not turn off gate |
| Pending release | migration/start/health failed | retain backup; retry exact digest after diagnosis, or approved schema-compatible rollback |
| Recovery needed | old image vs DB schema | rollback script checks fingerprint; explicit admin schema review; DB restore is separate authorized operation |

Quick safe diagnostics on VPS:
```bash
cd /opt/rentsnap
bash scripts/manage.sh status
bash scripts/manage.sh health
bash scripts/manage.sh logs backend
curl -i -H 'Host: rentsnap.getlogicgate.com' -H 'X-Forwarded-Proto: https' http://127.0.0.1:8031/healthz/
curl -i http://127.0.0.1:3031/dashboard
curl -i http://127.0.0.1:3031/api/backend/health
```
First deploy before accepted image refs: use `docker ps --filter label=com.docker.compose.project=rentsnap` and `docker logs <verified project container>`; do not run global destructive commands. Log collection must avoid credentials.
