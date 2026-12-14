# RentSnap production deployment — start here

**Status:** locally prepared patch, not deployed. Read `../APPLY_PATCH.md` first. Stop at any failed check. Commands explicitly identify the machine. Use only the allocated RentSnap ports; never change another application's configuration.

## Phase 1: Understand the project architecture

Source: `Backend/config/settings.py`, `Backend/config/urls.py`, `Frontend/lib/api.js`, `Frontend/lib/backend-proxy.mjs`, both Dockerfiles. The browser sends requests to Next.js `/api/backend/`; the Next server calls Django `http://backend:8000/api/...`. Host Nginx routes frontend to `127.0.0.1:3031`, direct API/admin/static/health to `127.0.0.1:8031`. `/api/backend/` must route to Next, not Django. PostgreSQL 16 is private (`postgres:5432`). No Redis or Celery required. See `docs/ARCHITECTURE.md`.

## Phase 2: Verify production application configuration

**Windows PowerShell, repository root.** Apply only the patch files; preserve the remaining application code. Rename `.dockerIgnore` to `.dockerignore` (case matters on Linux). Read `APPLY_PATCH.md` for commands and public repository data warning. Review `git status --short`. Confirm `Backend/config/healthz.py` and its route already exist. Keep `APP_ENV=production`, `DEBUG=False` on VPS; `TRUST_PROXY_HTTPS=True` only behind the controlled Nginx/Next proxy. `DJANGO_API_URL` is runtime; `NEXT_PUBLIC_SWAGGER_URL` is a build-time public URL. See env reference. Do not use real VPS secrets locally.

## Phase 3: Build and test Docker images

**Windows PowerShell, project root.** Docker Desktop must be running (Linux containers). Stop any old locally running services on ports 3031 and 8031, only if they belong to you.

```powershell
docker info
docker compose version
docker run --rm hello-world
docker build -t rentsnap-backend:local ./Backend
docker build -t rentsnap-frontend:local --build-arg NEXT_PUBLIC_SWAGGER_URL=http://localhost:8031/api/schema/swagger-ui/ ./Frontend
docker images
```

`-t` assigns a tag; the last path is the build context, case-sensitive in Linux; `--build-arg` sets the browser-visible Swagger link at compilation. The Django URL does not belong in a build argument.

```powershell
Copy-Item .env.docker.local.example .env.docker.local
python -c "import secrets; print(secrets.token_urlsafe(64)); print(secrets.token_hex(32))"
```

Paste the first generated value into SECRET_KEY, second into DB_PASSWORD in `.env.docker.local`. Keep it untracked. Do not overwrite an existing file with actual local data. Define a shortcut for this PowerShell session:

```powershell
function rsdocker { docker compose --env-file .env.docker.local -f compose.local.yaml @args }
rsdocker config --quiet
rsdocker up -d --wait --wait-timeout 180 postgres
rsdocker run --rm --no-deps backend python manage.py check
rsdocker run --rm --no-deps backend python manage.py makemigrations --check --dry-run
rsdocker run --rm --no-deps backend python manage.py migrate --noinput
rsdocker run --rm --no-deps backend python manage.py test
rsdocker up -d --wait --wait-timeout 240 backend frontend
rsdocker ps
curl.exe -i http://localhost:8031/healthz/
curl.exe -i http://localhost:3031/dashboard
curl.exe -i http://localhost:3031/api/backend/health
rsdocker exec backend python manage.py createsuperuser
```

`@args` forwards arguments, `--env-file` supplies Compose interpolation values, `-f` selects the file, `up` starts services, `--wait` waits for health, `run --rm` creates a temporary container and removes it, `--no-deps` avoids restarting the already-ready database, `exec` runs inside an existing container. The three HTTP checks must return 200. `/` intentionally redirects. Visit http://localhost:3031 and test real login/shop/inventory/rental/maintenance/payment workflows including tenant isolation. PostgreSQL tests must pass, including locking/concurrency tests. Check `rsdocker logs --tail 100 backend` or `frontend` for errors. `rsdocker down` removes local containers, retaining named volumes; do not add `-v` unless intentionally resetting disposable LOCAL data. Verify records survive down/up. Local DB is new, not an automatic copy of SQLite.

## Phase 4: Prepare local deployment infrastructure

The `deploy/` folder in this patch is the production source of truth. Review `config/project.env`, `compose/docker-compose.prod.yml`, environment templates, Nginx vhost, `postgres/init-app-role.sh`, scripts, and `.github/workflows/deploy-production.yml`. Fixed values: RentSnap, `/opt/rentsnap`, 3031/8031, `rentsnap.getlogicgate.com` (proposed; confirm admin approval), image repos `rentsnap-backend`/`rentsnap-frontend`. No auto ports. Do not copy the old pharmacy/automatic-port configuration over this one.

## Phase 5: Validate the local infrastructure

**Git Bash or WSL, repository root** (not Windows native Bash assumptions):

```bash
for f in deploy/scripts/*.sh deploy/postgres/*.sh; do bash -n "$f" || exit 1; done
```

**PowerShell, repo root:** use dummy runtime files temporarily (only if files do not already exist).

```powershell
Copy-Item deploy/env/backend.env.example deploy/env/backend.env
Copy-Item deploy/env/postgres.env.example deploy/env/postgres.env
Copy-Item deploy/env/frontend.env.example deploy/env/frontend.env
Copy-Item deploy/compose/image-tags.env.example deploy/compose/image-tags.env
docker compose --env-file deploy/config/project.env --env-file deploy/compose/image-tags.env -f deploy/compose/docker-compose.prod.yml config --quiet
```

This checks Compose rendering, not deployment. Do NOT start the production file locally: bind mounts and secrets are VPS-specific. Delete ONLY the temporary copies you just created after validation. Never delete real environment files. `docs/VALIDATION.md` distinguishes executed checks from remaining gates. CI performs full PostgreSQL testing, image smoke checks, Trivy vulnerability/secret scanning and Nginx syntax validation. Use ShellCheck and actionlint if installed. Resolve any failure before going live.

## Phase 6: Create the production subdomain

**DNS provider dashboard:** confirm `getlogicgate.com` and the actual public HTTP/HTTPS ingress IPv4 with infrastructure admin. Create an A record named `rentsnap` pointing to that verified public address. Do not assume the SSH jump address is the web ingress. Check stale AAAA records and any DNS proxy settings with admin. Both apps can share the same public IP because Nginx routes by hostname. From PowerShell:

```powershell
nslookup rentsnap.getlogicgate.com
nslookup -type=AAAA rentsnap.getlogicgate.com
```

DNS must resolve to approved ingress before TLS issuance.

## Phase 7: Prepare Docker Hub repositories

In Docker Hub create private repositories `rentsnap-backend` and `rentsnap-frontend` in the approved namespace. Generate a CI token with push/write (no delete if possible) and a separate VPS token with read-only pull access. Do not paste tokens into code or send them in chat. CI tags both images by full Git SHA; server resolves immutable digests. Keep prior digests available for rollback; avoid deleting registry releases needed for recovery.

## Phase 8: Transfer infrastructure configuration to the VPS

**Windows PowerShell:** verify `ssh rentsnap-vps`, then `ssh rentsnap` using the existing ProxyJump config and independently verified host keys. The previously reported No route to host must be resolved by the infrastructure administrator before proceeding. Confirm assigned deployment identity; personal `shamsan` access is for setup only if approved.

```powershell
ssh rentsnap "mkdir -p ~/rentsnap-stage"
scp -r deploy rentsnap:~/rentsnap-stage/
ssh rentsnap
```

Only `deploy/` is transferred, never the application repository, actual local env files, backups or private keys. Inspect the directory on the VPS (`ls -la ~/rentsnap-stage/deploy`). If updating existing staging, use a new clean staging directory. See `docs/VPS_SETUP.md`.

## Phase 9: Execute the VPS bootstrap process

**VPS terminal, deployment user:** read-only check first.

```bash
cd ~/rentsnap-stage/deploy
bash scripts/preflight.sh
```

Expected: Docker access, required tools, sufficient reported resources, exact allocated ports available or owned by the correct RentSnap services. Stop at any conflict. The shared admin must confirm Debian/Ubuntu Nginx include layout, no duplicate domain, ingress routing, disk capacity and allowed project ownership. Then, with explicit administrative approval:

```bash
bash scripts/bootstrap-vps.sh --install-nginx
```

This prepares `/opt/rentsnap`, secure credentials, data/media, logs, backups, release and staging directories. It does not install Docker globally or modify unrelated projects. If you lack sudo, admin can provision the exact directory and install the vhost; run bootstrap without `--install-nginx` only with approved ownership and media permissions. Never grant broad passwordless sudo to CI. Docker daemon membership itself is privileged. Bootstrap preserves existing files and refuses partial database state. If an existing production directory/data belongs to the old architecture, admin migration review is required, not a fresh bootstrap.

## Phase 10: Configure production environment variables

**VPS:** `cd /opt/rentsnap`. Runtime files are generated at `env/backend.env`, `env/postgres.env`, `env/frontend.env`, `env/backup.key`. Use a private terminal to review variable names and permissions; do not print values to logs or paste them in GitHub.

```bash
ls -l env/
bash -c 'source scripts/common.sh; validate_runtime'
```

Expected: `Runtime configuration validated (secrets not shown)`. PostgreSQL init creates a separate admin and non-superuser Django DB owner on empty DB only. Do not change existing env passwords without a coordinated DB role rotation. Configure SMTP only if real integrations require it (no mail sending code found). Back up encryption key securely offsite independently of archives; recovery needs it.

## Phase 11: Configure Nginx and SSL

**VPS with administrator:** verify installed site and `sudo nginx -t`; do not overwrite another virtual host. Confirm the A record matches approved ingress and external port 80/443 forwarding reaches this Nginx. For direct IPv4 ingress after DNS propagation:

```bash
cd /opt/rentsnap
bash scripts/setup-ssl.sh --approved-ingress VERIFIED_PUBLIC_IPV4
sudo certbot renew --dry-run --cert-name rentsnap.getlogicgate.com
```

Replace placeholder with admin-approved IPv4. If a fronting proxy or multiple A/AAAA addresses are intentional, stop and use the administrator's certificate process. Script does not assume SSH bastion is public web ingress. Certbot changes only the approved RentSnap site; check `sudo nginx -t`. HTTP redirects to HTTPS. A temporary 502 before app containers start is expected; certificate issuance still requires working challenge routing. Do not disable TLS checks or HTTPS redirect to fix application issues.

## Phase 12: Configure GitHub Actions CI/CD

**GitHub:** current default and only observed branch is `main`. Proposed production branch is `production`. First commit patch to main after review; run workflow manually on main with `PRODUCTION_ENABLED=false`. This performs CI, image builds and local smoke checks without publishing/deploying. Review results. Use an approved protected production branch and review policy; create it only after validation. Both application images are rebuilt for correctness. Configuration changes are staged; installed operational config differences stop deployment until admin reviews and installs the matching configuration. No first-time sudo in CI. See `docs/CI_CD_SETUP.md`.

## Phase 13: Configure GitHub secrets and variables

**GitHub repository settings → Environments → production:** restrict branch and require reviewer approval where available. **Settings → Secrets and variables → Actions:** create variables/secrets exactly as in `docs/CI_CD_SETUP.md`. Keep `PRODUCTION_ENABLED=false` until all prerequisites are ready. Use separately authorized CI keys for bastion and private host if required; verify both host fingerprints from admin. Backend/database secrets stay on VPS. VPS needs its own registry pull login:

```bash
read -r -p 'Docker Hub username: ' ns
read -r -s -p 'Read-only token: ' token; echo
printf '%s' "$token" | docker login -u "$ns" --password-stdin
unset token ns
```

Run as the deployment user that CI will use, not root. Keep Docker credentials protected.

## Phase 14: Perform the first production deployment

**GitHub:** after approval, set `PRODUCTION_ENABLED=true`; manually run workflow from `production` (or approved push triggers it). CI tests → builds → smoke tests → scans → tags/pushes → gated SSH release. The server checks staged infrastructure, pulls both images, resolves immutable digests, initializes PostgreSQL, encrypts a pre-migration backup, checks migrations, migrates, starts apps, checks internal and public HTTPS, and records release. No manually building images on VPS. A failing step stops deployment. A release marked pending means schema may have changed; do not blindly roll back.

## Phase 15: Verify the production application

**VPS:**

```bash
cd /opt/rentsnap
bash scripts/manage.sh status
bash scripts/manage.sh health
bash scripts/manage.sh releases
bash scripts/manage.sh logs backend
```

All services healthy; logs follow until Ctrl+C (containers keep running). **Browser:** https://rentsnap.getlogicgate.com/dashboard, `/api/backend/health`, `/healthz/`, `/admin/`, `/api/schema/swagger-ui/`. Verify login/JWT refresh, shop isolation, stock and rental lifecycle, payments, maintenance, admin CSS, HTTPS certificate and persistence. Create admin via Compose only if approved; see VPS guide. Check backups and run isolated restore test before opening to real customers. Verify from an external network as well as VPS.

## Phase 16: Understand future deployments, backup and rollback

**VPS:** after first verified release:

```bash
bash scripts/manage.sh backup
bash scripts/manage.sh schedule-backups
bash scripts/manage.sh releases
bash scripts/manage.sh disk
```

Nightly backup at 02:30 server-local time; 14-day local encrypted retention. Copy encrypted backups offsite using approved storage and separately escrow the key. Test recovery with `bash scripts/manage.sh restore-test BACKUP_FILENAME.tar.gpg` (temporary DB only). Rollback only after administrator reviews schema compatibility and matching config fingerprint: `bash scripts/rollback.sh --schema-compatible previous.env` (or `failed-previous.env` after failed release). Application rollback never reverses migrations. If first release fails, retry identical immutable release after diagnosis; for changed candidate, admin must review DB and explicitly archive/resolve `releases/pending.env` before allowing a new release. Never delete production volumes, global prune, or reset unrelated services. See troubleshooting and architecture docs.
