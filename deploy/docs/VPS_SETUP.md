# VPS setup and operation

Read README phases 6–11 first. The previously supplied personal SSH aliases use jump host `rentsnap-vps` and private target `rentsnap`; the reported No route to host was never verified resolved. Ask infrastructure administrator to confirm target route, forwarding, authorized keys and fingerprints. Do not change routes/firewalls yourself. Do not assume jump host's IP is public web ingress.

PowerShell:
```powershell
ssh rentsnap-vps
# exit after successful test
ssh rentsnap
# exit; if both work:
ssh rentsnap "mkdir -p ~/rentsnap-stage"
scp -r deploy rentsnap:~/rentsnap-stage/
ssh rentsnap
```
Check host identity against independently supplied fingerprints; never disable StrictHostKeyChecking. On VPS:
```bash
cd ~/rentsnap-stage/deploy
bash scripts/preflight.sh
```
Read-only report: OS/arch, Docker availability, Compose, nginx/certbot presence, free memory/disk, project permissions, current Docker publications and listeners. Admin must confirm public ingress, other vhosts, sufficient resources and permissions. If port 3031/8031 occupied by unrelated application, STOP. No automatic port changes. If missing prerequisites ask admin to install Docker Engine + Compose plugin, existing Nginx + certbot nginx plugin, curl, iproute2, flock/util-linux, openssl, python3, gpg and cron; do not install globally yourself. Docker access can be equivalent to root; dedicated trusted deployment identity only.

With authorized sudo and Debian/Ubuntu Nginx sites layout:
```bash
bash scripts/bootstrap-vps.sh --install-nginx
cd /opt/rentsnap
bash -c 'source scripts/common.sh; validate_runtime'
```
If sudo not granted, administrator may prepare `/opt/rentsnap` with correct owner, run authorized media UID 1001 ownership setup and install vhost using existing Nginx include layout. Do not rerun bootstrap as root: ownership must match deployment identity. Existing data/env preserved. A partially initialized environment is a blocker. The script refuses an old database without its original credentials. For an existing old RentSnap deployment with different database roles, arrange migration/role provisioning, never delete data.

Admin confirms DNS A and AAAA, external ingress, certificate policy. Use `bash scripts/setup-ssl.sh --approved-ingress VERIFIED_PUBLIC_IPV4` for one approved IPv4; otherwise admin handles TLS via existing proxy/cert infrastructure. Never overwrite a live Certbot-managed site with HTTP template. `sudo nginx -t` before reload. If cert already exists, admin verifies it covers exact hostname. Verify `sudo certbot renew --dry-run --cert-name rentsnap.getlogicgate.com`.

VPS layout:
```
/opt/rentsnap/
  config/project.env
  compose/docker-compose.prod.yml
  compose/image-tags.env           # after release
  env/{backend.env,postgres.env,frontend.env,backup.key}
  scripts/
  postgres/init-app-role.sh
  nginx/rentsnap.conf               # source template, not live TLS config
  docs/
  data/{postgres,media}
  backups/
  logs/
  releases/
  incoming/
  deploy.lock
```

Production user login for private Docker Hub:
```bash
read -r -p 'Docker Hub username: ' ns
read -r -s -p 'Read-only token: ' token; echo
printf '%s' "$token" | docker login -u "$ns" --password-stdin
unset token ns
```
Run as the exact authorized CI deployment account (same home Docker config and project permissions).

After approved first release:
```bash
cd /opt/rentsnap
bash scripts/manage.sh status
bash scripts/manage.sh health
bash scripts/manage.sh releases
# administrative superuser only if approved
bash -c 'source scripts/common.sh; compose exec backend python manage.py createsuperuser'
bash scripts/manage.sh backup
bash scripts/manage.sh schedule-backups
# Use actual filename under backups; isolated temporary DB
bash scripts/manage.sh restore-test BACKUP_FILENAME.tar.gpg
```

Configuration changes after bootstrap: CI stages new `deploy/` under `/opt/rentsnap/incoming/<SHA>`, and deploy refuses mismatches. Admin compares `diff -ru` (only nonsecret config/compose/scripts/nginx/postgres dirs, exclude generated image-tags.env), reviews and installs just intended changed files with a project lock and maintenance plan. Never copy over env/data/releases/backups or the live certificate-managed site. Preserve old config snapshot from release history. Validate Bash, Compose, and `sudo nginx -t` before any Nginx reload. Retry CI. Infrastructure changes cannot be silently applied by CI.

Recovery: pending release blocks unrelated new deployment; old accepted pointer is retained. If safe, retry same release digest. For failed later release, review schema changes and config, then `bash scripts/rollback.sh --schema-compatible failed-previous.env`. For rollback of a healthy new release use `previous.env`. If fingerprint differs, admin restores reviewed prior config first; never blindly extract over live system. If no prior release exists, inspect logs, schema and backup. A changed candidate requires explicit administrator review and archival of the pending marker under the lock, then re-run release. No automatic DB downgrade. DB recovery is separate authorized destructive operation using tested backups and downtime plan.

Backups: cron runs 02:30 local server time under deployment user's crontab, logs through `logger -t rentsnap-backup`. `journalctl -t rentsnap-backup` if authorized. Local retention 14 days. Securely copy `.tar.gpg` archives to approved offsite storage using a separate backup identity and retention policy. Store `/opt/rentsnap/env/backup.key` in approved secure password manager/escrow separately; loss makes encrypted backup unrecoverable. Do not put it in GitHub. `pg_dump` consistent DB snapshot; media tar separate snapshot (no current upload models; if uploads introduced, coordinate consistency). Restore test consumes disk/CPU; run at low load. Never test restore against the production DB name.
