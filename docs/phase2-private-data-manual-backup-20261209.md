# Private GitHub research data repository and manual backup
User decision 2026-12-09: GitHub primary, manual PC backup only. No NAS or scheduled PC backup.

## One-time setup blocker
Authenticated repository inventory returned investlab-dashboard and investlab-test-pages, both public; whsmac/investlab-research-data returned 404 (not visible, absent or inaccessible). Available connector has no create-repository operation. User can create at https://github.com/new?owner=whsmac&name=investlab-research-data&visibility=private . Select owner whsmac, repository name investlab-research-data, Private, add README, no license, no unrelated files. Verify private visibility and connector access before any official data transfer; do not store data on public code branch. No PAT or credential requested in chat. If connector not authorized, update repository selection in GitHub App settings without granting unrelated access.

## Manual backup command
After private repository exists and is populated, on personal computer with Git and Python 3.10+ authenticated to GitHub (credential manager, not token in command), run from checkout of this code:
```
python3 -m scripts.long_risk_manual_git_backup create ~/Documents/INVESTLAB-Backups
```
Result: uniquely dated directory with research-data.bundle (all advertised refs and reachable Git history) and manifest.json (refs, HEAD, capture time, SHA-256). The tool automatically clones to a temporary bare mirror, creates full bundle, restores to a second temporary bare repo, runs strict git fsck and compares refs; no remote writes. Retain returned manifest_sha256 separately in a trusted record under user's control (not only next to bundle). A self-reported checksum is not external proof; independently compare later:
```
python3 -m scripts.long_risk_manual_git_backup verify BACKUP_DIRECTORY --expected-sha256 TRUSTED_HASH
python3 -m scripts.long_risk_manual_git_backup restore BACKUP_DIRECTORY NEW_EMPTY_TARGET.git --expected-sha256 TRUSTED_HASH
```
Restore produces local bare repository, not a push. Keep previous dated copies. Backup is recovery as of capture, not continuous replication. Scope excludes issues, permissions, secrets, Actions artifacts, unreachable objects, external LFS/submodule content; no LFS/submodules are planned for data repository. Later V2 manifest verification still required in addition to Git integrity. Weekly cadence recommendation only, no reminder or schedule created. Tested on disposable real Git repositories in CI; actual private repository, macOS authentication and real PC backup not yet verified.

## Next after repository setup
Read-only confirm privacy/identity, validate narrow official Board source rights (https://www.federalreserve.gov/disclaimer.htm), ingest exact H6 M2 V2 latest-vintage snapshot as primary-acquired, preserve raw hash/release lineage, verify readback and manual PC recovery, record independent checkpoint before finalization. Do not mark backup current when not performed; do not change synthetic dual-copy safety gate. No automatic recurring collection, real DB, alert, portfolio or TEST deployment until appropriate prerequisites. 
