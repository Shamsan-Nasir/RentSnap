# Validation report

Implementation baseline: supplied Rentsnap.zip plus read-only GitHub metadata and key file comparison. No live VPS or GitHub write. Archive working copy and remote main have different recorded commit IDs; review diff before committing.

## Executed locally

| Check | Result |
|---|---|
| Bash syntax, 10 operational scripts + PostgreSQL init script | 11/11 passed, including final revisions |
| Bash syntax for 9 GitHub workflow run blocks | 9/9 passed |
| YAML parse, local Compose, production Compose, frontend Compose and workflow | 4/4 passed |
| Port isolation static assertions | Passed; backend 8031, frontend 3031, loopback, no postgres host port |
| Nginx isolated `nginx -t` | Passed, temporary config only, no server change |
| Production runtime validator with dummy secrets | Passed |
| Image reference parser accepts full SHA/sha256 digest and rejects latest | Passed |
| Git ignore behavior in disposable repo | Passed for real env/backup/venv exclusions and templates |
| Python AST source parse | 97 files passed |
| `npm test` on source + patch, Node 22.16.0 | 14 passed, 0 failures |
| `python manage.py check` on source + patch, SQLite | 0 issues |
| `python manage.py makemigrations --check --dry-run` | No changes detected |
| `python manage.py test --parallel 4 --noinput` | 198 discovered, 188 passed, 10 skipped, 0 failures (23.647s) |

Backend runtime validation was on Linux Python 3.13 with SQLite, using extracted pure-Python packages from the supplied virtual environment and available system dependencies; no Windows binaries, actual secrets, or existing databases were used. This is a partial runtime check, not a substitute for a clean Python 3.12 install or PostgreSQL. The 10 PostgreSQL-feature-dependent tests were skipped; concurrency/row locking must be tested against PostgreSQL. Test emitted staticfiles directory warning (collectstatic not run for this SQLite test). Frontend tests are native JS helper/proxy tests, not a browser or production Next build.

## Not executed in this environment

- Docker daemon, image builds, Docker Compose `config --quiet` and container startup (Docker unavailable).
- Full PostgreSQL tests and actual initialization of non-superuser role (PostgreSQL server unavailable).
- Actual production `collectstatic` in container and full Next.js build (requires clean Linux dependency install).
- ShellCheck and actionlint (not installed); YAML/shell syntax is not a full actionlint validation.
- Container vulnerability/secret scanning, registry push/pull, digest resolution on real Docker images.
- Live VPS preflight, Docker permissions, architecture, port availability, shared Nginx config, DNS, Certbot.
- GitHub Actions execution, jump-host access, backup encryption/restore end-to-end, rollback/release testing and offsite copy.

## Required gates before production

1. Apply patch and address publicly tracked SQLite backup and virtual environment; review any historical exposure. Run local image builds, full PostgreSQL tests, local Compose smoke and real browser checks (README phases 1–5).
2. Run GitHub workflow manually on main with PRODUCTION_ENABLED=false. CI tests, builds, production static check, smoke and pinned vulnerability/secret scans must pass. Review failures; do not bypass.
3. Confirm public ingress/domain, SSH jump connectivity, dedicated deployment identity, VPS x86_64, fixed ports and permissions with infrastructure admin. Run preflight/bootstrap only after authorization.
4. Configure Docker Hub and TLS, GitHub credentials/approval. Enable gate only after confirmed. Perform first production deployment; verify public routing and backups, test isolated restore and approved rollback procedure before real customer data.
5. Offsite backup and key escrow are admin-managed, not automated. Resource limits not imposed without measured capacity; initial Gunicorn settings are proposed. Future Redis/throttle design and media upload controls require separate review if enabled.

This is an implementation package with partial validation, not a claim of production readiness.
