# GitHub Actions and Docker Hub

Verified public repository: https://github.com/Shamsan-Nasir/RentSnap. Default/observed branch main; production branch is proposed, not created. Connector has no push permission. Workflows are prepared locally. Protect production branch and use GitHub production environment approvals where supported.

1. Create two private Docker Hub repositories in approved namespace: `rentsnap-backend`, `rentsnap-frontend`. Create CI write token and VPS read-only token. Do not share personal SSH keys. Keep previous digests/tags in registry; configure retention consistent with release history/backup recovery.
2. GitHub repository Settings → Secrets and variables → Actions. Add **repository variables** (not solely environment variables, because build/publish gate is evaluated before deploy environment):

| Name | Format/purpose |
|---|---|
| PRODUCTION_ENABLED | `false` until approved; `true` enables registry publication and production deploy |
| DOCKER_HUB_USERNAME | Approved Docker Hub namespace/login, lowercase |
| VPS_HOST | Approved target hostname or IPv4; private IP if using jump |
| VPS_PORT | Target SSH port as digits |
| VPS_USER | Dedicated deployment identity |
| VPS_KNOWN_HOSTS | Independently verified OpenSSH known_hosts lines for target and jump, `[host]:port` for non-default ports |
| VPS_JUMP_HOST | Optional approved jump hostname/IP |
| VPS_JUMP_PORT | Optional jump SSH port |
| VPS_JUMP_USER | Optional dedicated bastion user |

| Repository secret | Purpose |
|---|---|
| DOCKER_HUB_PAT | Write/push token (no delete where possible) |
| VPS_SSH_KEY | Dedicated target private key, entire OpenSSH key with line breaks, suitable for noninteractive CI |
| VPS_JUMP_SSH_KEY | Required only when jump configured; separately authorized jump private key |

The proposed domain is fixed in the nonsecret repository config; no duplicated PROJECT_DOMAIN variable is needed. Actual runtime DB passwords, secret key, backup key, SMTP secrets and VPS pull token are not GitHub secrets. Production environment: Settings → Environments → production, limit to `production` branch, enable required reviewers if available. The publish step is protected by branch and enable variable; environment approval gates SSH deployment. Do not allow unreviewed pushes to production. If registry publication itself must be approval-gated, move publication to a protected release job before enabling; avoid exposing write tokens to untrusted workflows.

SSH keys: administrator authorizes CI public keys on target and jump; supply verified host fingerprints from server console. For example nonstandard jump port known_hosts uses `[jump-ip]:2222 ssh-ed25519 ...`; target default port uses `private-ip ssh-ed25519 ...`. Do not blindly trust ssh-keyscan output, disable host verification, or reuse personal keys. The earlier personal jump connection error must be fixed first. GitHub-hosted runner must be allowed to reach the jump SSH endpoint and target via forwarding. If firewall allowlisting or private connectivity prohibits hosted runners, administrator must choose an approved runner/network before enabling.

3. On VPS authenticate read-only Docker Hub under deployment identity (VPS_SETUP.md).
4. Review patch, run local stack; commit reviewed files to main. Do not `git add .` until secret/backup untracking verified. Stage explicit files. Push main. Actions → RentSnap production → Run workflow → main. With gate false CI runs tests/build/scans but no publish/deploy. Fix every failure.
5. Create/approve production branch (if not already established):
```powershell
git switch main
git switch -c production
git push -u origin production
```
Keep PRODUCTION_ENABLED=false at first. Ensure infrastructure and SSL set up, verify SSH and registry credentials, set production environment approvals. Then set PRODUCTION_ENABLED=true and manually run workflow from production.
6. CI source tests on PostgreSQL, frontend npm ci/test, Compose/Bash/Nginx validation, build linux/amd64 both images, production collectstatic check, disposable local stack smoke, pinned Trivy high/critical vulnerability and secret scans, registry push with full commit SHA, protected SSH deploy. The server resolves immutable digests, backs up before migrate, starts containers, checks internal/public health, records release. Runner performs external HTTPS smoke test again. `cancel-in-progress: false` prevents newer pushes cancelling active migration.
7. On failure, open Actions job logs; do not rerun a failed release blindly. Review `releases/pending.env`, health and DB migrations. Config mismatch is deliberate safety gate; see VPS_SETUP. New candidate cannot bypass unresolved pending release. Application rollback requires explicit schema compatibility and matching configuration. First failure may have no previous release.
