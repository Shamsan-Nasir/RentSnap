# Environment variable reference

Templates are tracked; actual files generated on VPS mode 0600. All Django variables below are read at runtime in `Backend/config/settings.py`. The template explicitly sets production-critical choices; optional settings use existing source defaults. Do not source actual env files as shell code. Use simple KEY=value, quote values only if necessary, no shell substitution. `validate_runtime` checks mandatory values without printing secrets. For local Docker use `.env.docker.local` with dummy credentials, `APP_ENV=local`, HTTP only.

| Variable | Service | Required | Build/runtime | Secret | Expected production value/default | Purpose |
|---|---|---|---|---|---|---|
| `ALLOWED_HOSTS` | Django | yes | Runtime | no | domain,backend,127.0.0.1,localhost | Accepted hostnames, comma-separated |
| `APP_ENV` | Django | yes | Runtime | no | production | Explicit environment selector before Django import |
| `CACHE_KEY_PREFIX` | Django | no | Runtime | no | rentsnap:production | Cache key namespace |
| `CACHE_TIMEOUT` | Django | no | Runtime | no | 300 | Cache lifetime seconds |
| `CORS_ALLOWED_ORIGINS` | Django | no | Runtime | no | same domain | Allowed browser origins |
| `CORS_ALLOW_CREDENTIALS` | Django | no | Runtime | no | False | JWT header auth, no cross-origin cookies |
| `CSRF_COOKIE_HTTPONLY` | Django | no | Runtime | no | False | Prevent JavaScript reading CSRF cookie when compatible |
| `CSRF_COOKIE_SECURE` | Django | yes | Runtime | no | True | HTTPS-only CSRF cookies |
| `CSRF_TRUSTED_ORIGINS` | Django | no | Runtime | no | same domain | Trusted CSRF origin |
| `DATABASE_URL` | Django | no | Runtime | yes | unset | Overrides DB_*; forbidden in this isolated production design |
| `DATA_UPLOAD_MAX_NUMBER_FIELDS` | Django | no | Runtime | no | 1000 | Form field count cap |
| `DB_CONN_MAX_AGE` | Django | no | Runtime | no | 60 | Connection reuse seconds |
| `DB_ENGINE` | Django | yes | Runtime | no | postgresql | Production database |
| `DB_HOST` | Django | yes | Runtime | no | postgres | Compose DNS name |
| `DB_NAME` | Django | yes | Runtime | no | rentsnap | Application DB |
| `DB_PASSWORD` | Django | yes | Runtime | yes | generated | Must match APP_DB_PASSWORD |
| `DB_PORT` | Django | yes | Runtime | no | 5432 | Internal port |
| `DB_SSL_REQUIRE` | Django | no | Runtime | no | False | Private on-host Docker network; remote DB would require TLS review |
| `DB_USER` | Django | yes | Runtime | no | rentsnap_user | Non-superuser DB owner |
| `DEBUG` | Django | yes | Runtime | no | False | Disable debug |
| `DEFAULT_FROM_EMAIL` | Django | no | Runtime | no | webmaster@localhost | Set approved sender if mail enabled |
| `DJANGO_LOG_LEVEL` | Django | no | Runtime | no | INFO | Console logs |
| `EMAIL_BACKEND` | Django | no | Runtime | no | SMTP in production | No mail-send implementation found |
| `EMAIL_HOST` | Django | no | Runtime | no | localhost | SMTP server when configured |
| `EMAIL_HOST_PASSWORD` | Django | no | Runtime | yes | unset | SMTP credentials |
| `EMAIL_HOST_USER` | Django | no | Runtime | potential | unset | SMTP username |
| `EMAIL_PORT` | Django | no | Runtime | no | 587 | SMTP port |
| `EMAIL_TIMEOUT` | Django | no | Runtime | no | 15 | SMTP timeout seconds |
| `EMAIL_USE_SSL` | Django | no | Runtime | no | False | Implicit TLS, mutually exclusive with STARTTLS |
| `EMAIL_USE_TLS` | Django | no | Runtime | no | True | STARTTLS |
| `ENABLE_THROTTLING` | Django | no | Runtime | no | False | Requires design review, shared cache for consistent multi-worker throttling |
| `FRONTEND_URL` | Django | yes | Runtime | no | https://rentsnap.getlogicgate.com | Frontend origin |
| `JWT_ACCESS_TOKEN_MINUTES` | Django | no | Runtime | no | 5 | Access token lifetime |
| `JWT_REFRESH_TOKEN_DAYS` | Django | no | Runtime | no | 1 | Refresh token lifetime |
| `JWT_ROTATE_REFRESH_TOKENS` | Django | no | Runtime | no | False | Refresh rotation and blacklisting toggle |
| `JWT_SIGNING_KEY` | Django | no | Runtime | yes | defaults SECRET_KEY | Optional separate signing key; do not rotate without session impact review |
| `MAX_UPLOAD_SIZE` | Django | no | Runtime | no | 10485760 | Custom limit needs validators; Nginx body cap separately |
| `MEDIA_ROOT` | Django | no | Runtime | no | /app/media | Persistent media mount |
| `PAGE_SIZE` | Django | no | Runtime | no | 20 | Default API pagination |
| `REDIS_URL` | Django | no | Runtime | potential | unset | Only if Redis later provisioned |
| `SECRET_KEY` | Django | yes | Runtime | yes | generated | Django signing secret, >=50 characters |
| `SECURE_HSTS_INCLUDE_SUBDOMAINS` | Django | no | Runtime | no | False | Do not apply to subdomains without review |
| `SECURE_HSTS_PRELOAD` | Django | no | Runtime | no | False | Do not preload initially |
| `SECURE_HSTS_SECONDS` | Django | no | Runtime | no | 0 initially | Increase only after verified TLS |
| `SECURE_SSL_REDIRECT` | Django | yes | Runtime | no | True | Redirect insecure requests |
| `SESSION_COOKIE_SECURE` | Django | yes | Runtime | no | True | HTTPS-only admin sessions |
| `THROTTLE_ANON_RATE` | Django | no | Runtime | no | 30/min | Anonymous throttle when enabled |
| `THROTTLE_LOGIN_RATE` | Django | no | Runtime | no | 5/min | Rate definition; view-specific throttle not automatically enabled |
| `THROTTLE_USER_RATE` | Django | no | Runtime | no | 120/min | User throttle when enabled |
| `TIME_ZONE` | Django | no | Runtime | no | Asia/Dhaka | Application time zone |
| `TRUST_PROXY_HTTPS` | Django | yes | Runtime | no | True | Trust controlled X-Forwarded-Proto |
| `TRUST_PROXY_SSL_HEADER` | Django | no | Runtime | no | legacy alias | Fallback only, use TRUST_PROXY_HTTPS |
| `USE_REDIS` | Django | yes | Runtime | no | False | No Redis service in current production |

Other verified/configured variables:

| Variable | Service | Required | Time | Secret | Source/purpose |
|---|---|---|---|---|---|
| RUN_MIGRATIONS | backend | yes | runtime | no | entrypoint.sh; false, separate migration step |
| COLLECT_STATIC | backend | yes | runtime | no | entrypoint.sh; true for WhiteNoise |
| GUNICORN_CMD_ARGS | backend | no | runtime | no | Gunicorn; initial 2 workers/2 threads/60s timeout; tune after load measurement |
| DJANGO_SETTINGS_MODULE | backend | yes | runtime | no | Dockerfile: config.settings |
| DJANGO_API_URL | frontend | yes | runtime | no | Frontend/lib/backend-proxy.mjs: http://backend:8000 |
| DJANGO_PROXY_HTTPS | frontend | yes | runtime | no | Frontend/lib/backend-proxy.mjs; true only trusted production TLS path |
| NEXT_PUBLIC_SWAGGER_URL | frontend | no | build | no | WorkspaceShell.jsx, Dockerfile; /api/schema/swagger-ui/ prod; local backend URL for local image |
| NODE_ENV / PORT / HOSTNAME | frontend | yes | runtime | no | Dockerfile production/3000/0.0.0.0 |
| NEXT_TELEMETRY_DISABLED | frontend | no | build/runtime | no | Dockerfile 1 |
| POSTGRES_DB | postgres | yes | initialization | no | official image; rentsnap |
| POSTGRES_USER | postgres | yes | initialization | no | official image; rentsnap_admin |
| POSTGRES_PASSWORD | postgres | yes | initialization | yes | generated cluster admin password |
| APP_DB_USER | postgres | yes | initialization | no | deploy/postgres/init-app-role.sh; rentsnap_user |
| APP_DB_PASSWORD | postgres | yes | initialization | yes | same as DB_PASSWORD, distinct from admin password |
| BACKEND_IMAGE / FRONTEND_IMAGE | Compose | yes | release | no | image-tags.env; versioned SHA/digest refs |
| backup.key | backup scripts | yes | runtime | yes | independent randomly generated GPG passphrase file; escrow separately |

`project.env` centralizes nonsecret allocation and retention. Values duplicated in Nginx/env templates must agree; runtime validation/preflight enforces assigned ports and domain. Actual PostgreSQL initialization variables only affect an empty data directory. Never change env passwords expecting existing database roles to update. Never print `docker compose config` on VPS because it may resolve secrets; use `config --quiet`.
