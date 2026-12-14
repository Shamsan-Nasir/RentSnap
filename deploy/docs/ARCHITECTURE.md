# Verified architecture and decisions

Baseline: provided Rentsnap.zip (archive working source, Git HEAD a6069f9), with live GitHub main 84c9245 cross-check of critical files. GitHub reports public repo, only branch main, read-only connector. No VPS inspection performed.

| Source | Verified fact | Infrastructure consequence |
|---|---|---|
| Backend/Dockerfile | Python 3.12, Gunicorn config.wsgi, 8000, non-root UID 1001 | Runtime curl needed; build context Backend |
| Backend/config/settings.py | Explicit APP_ENV, PostgreSQL support, JWT-only DRF, secure production cookies, optional Redis, WhiteNoise | APP_ENV=production; proxy trust; collectstatic on startup; no Redis by default |
| Backend/config/urls.py | /api/, /admin/, /healthz/ | Nginx route direct API/admin/health to Django |
| Backend/core/urls.py and views.py | /api/health/ public liveness; database readiness separate | Check both Django and Next proxy |
| Frontend/lib/api.js | fetch /api/backend/...; JWT in sessionStorage | Keep existing browser same-origin path |
| Frontend/lib/backend-proxy.mjs | Runtime DJANGO_API_URL + /api/; rejects redirects and only allowlisted methods | Set internal service URL; send fixed HTTPS header only in trusted production |
| Frontend/components/WorkspaceShell.jsx | NEXT_PUBLIC_SWAGGER_URL browser link | Correct build arg; same-domain relative production URL |
| Frontend/app/page.js | redirect('/dashboard') | Health check /dashboard HTTP 200, not / |
| Frontend/package.json + lock | Next 16 / React 19; lock resolves Next 16.4.6; node tests | Node 22 image; npm ci; npm test |
| Backend entrypoint | check, optional migrate, optional collectstatic, exec | RUN_MIGRATIONS=false in production; explicit migrate release step |
| Backend app models | no FileField/ImageField or background-worker implementation found | no public media route, no Celery/Redis service; media mount retained for future compatible storage |
| Backend tests incl rentals/payment/maintenance concurrency | PostgreSQL select_for_update tests | full PostgreSQL validation mandatory; SQLite alone insufficient |
| Dockerignore files | wrong capitalization; frontend malformed | corrected lower-case files; exclude env and development artifacts |
| Backend requirements | UTF-16 BOM; duplicates psycopg; common dependencies missing | UTF-8 and common pinned deps from archive, Gunicorn in Docker requirements |

Fixed ports: public 80/443 via existing host Nginx; frontend 127.0.0.1:3031→3000, backend 127.0.0.1:8031→8000; PostgreSQL postgres:5432 internal only. Compose project rentsnap, /opt/rentsnap, proposed rentsnap.getlogicgate.com. QueueBee not included.

Production network: browser → HTTPS Nginx → Next.js or Django. `/api/backend/` is routed to Next first, then internal Django; `/api/`, `/admin/`, `/static/`, `/healthz/` go to Django. Static served by WhiteNoise; no public `/media/` because no upload fields currently found. Backend only trusts forwarded HTTPS header from host Nginx and controlled frontend server; ports loopback, private network, no untrusted network peers. HTTP initially redirected after Certbot. HSTS start at 0, increase after HTTPS review.

PostgreSQL 16 Bookworm initial superuser rentsnap_admin, application DB owner rentsnap_user (non-superuser). Migration role not separate from app owner in this initial design. Both services isolated, PostgreSQL bind-mount `/opt/rentsnap/data/postgres`. Media bind-mount `/opt/rentsnap/data/media`; UID 1001. Local testing uses separate Compose project and named volumes, dummy secrets, HTTP only.

CI builds both application images for linux/amd64 with full SHA tags, checks and scans, then production gate and environment approval. VPS pulls image tags and resolves RepoDigests. Release metadata stores immutable references, config fingerprints and nonsecret config snapshots. Config changes require explicit administrative review/install; no automatic replacement of live Nginx or operational scripts. Pending release blocks new different candidate until reviewed. Backups are encrypted DB + media + image refs; local retention 14 days, offsite copy is manual/administrator-managed. Restore test creates a temporary separate database, never overwrites production.

Open requirements: approved domain and public ingress, architecture x86_64, available ports and resources, existing Nginx/Certbot/SSH setup, dedicated CI user/keys, registry namespace and tokens, Docker/Compose runtime validation, full PostgreSQL test execution. Source archive does not prove live readiness. No app logic or migrations changed.
