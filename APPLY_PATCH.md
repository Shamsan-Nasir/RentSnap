# Apply RentSnap deployment patch

This ZIP contains only changed/new files, not the whole application, database, virtual environments, or real credentials. Extract into your current repository root with `Backend/` and `Frontend/` capitalized. Review existing changes before overwriting. GitHub main was observed at `84c9245ff01983c25b14f9787a0de11aaae7869d`; uploaded archive recorded main at `a6069f91048755b42976f968aa9588d0c647d18b`. The uploaded working source is the implementation baseline; key live files were cross-checked. No GitHub changes were pushed.

**Windows PowerShell, repo root, BEFORE extraction:** Git case-only renames can be problematic on Windows. If tracked old files exist, rename in two steps:
```powershell
git mv Backend/.dockerIgnore Backend/dockerignore.rename-temp
git mv Backend/dockerignore.rename-temp Backend/.dockerignore
git mv Frontend/.dockerIgnore Frontend/dockerignore.rename-temp
git mv Frontend/dockerignore.rename-temp Frontend/.dockerignore
```
If not tracked, use Rename-Item twice per file, or delete the obsolete file after preserving any relevant rules. After extraction verify `Get-ChildItem -Force Backend,Frontend` and `git status --short` show exactly `.dockerignore`. Do not keep both names. Merge root .gitignore/.gitattributes if you created them after exporting the archive. Keep all other application code.

**Public repository concern:** GitHub tree contains `Backend/db.sqlite3.day7.backup` and `Backend/.venv-32-backup/`. I did not read the database contents. Treat potentially sensitive contents as exposed. Make repository private if appropriate; review/rotate any credentials or personal data exposed, coordinate history cleanup with collaborators. Simply untracking does not erase Git history. Preserve your local copies, then:
```powershell
git rm --cached -- Backend/db.sqlite3.day7.backup
git rm -r --cached -- Backend/.venv-32-backup
git status --short
```
These commands remove tracked index entries, not the local backup files. Only run if those paths are tracked. Do not commit real `.env`, DB data or private keys. Use `git check-ignore -v Backend/.env Backend/.venv-32-backup Backend/db.sqlite3.day7.backup` to check rules.

**Next:** open `deploy/README.md` and complete Phase 3 before doing any VPS setup. No production gate should be enabled until all local/CI and VPS preflight checks pass.
