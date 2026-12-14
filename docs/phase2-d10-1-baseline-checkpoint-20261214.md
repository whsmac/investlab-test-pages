# D10-1 — approved requirements baseline and entry checkpoint (2026-12-14)

- D9 handover: 05eec70244633a6f23a31488e84f09d267203bf7. Direct branch head match; prior UI and Pilot no-deploy runs 49283242237 / 49283242327 completed successfully.
- Direct reads at D9 head and preserved document commit e9a64837146ea4385b7c68bc13b6221446610b2e: 587 trace rows each, 587 unique IDs, exact requirement text (column 3) differences 0, missing IDs 0, execution mapping 587 unique IDs, unmatched IDs 0. OP-01–57 read from preserved commit, 57 unique rows. OP not started.
- Current statuses: 165 partial, 421 unconfirmed, 1 superseded (23-107 replaced by 23-136); 586 unfinished, one superseded, zero final completions. 25/26 combined 109 partial per handover. No status promotion based on structural or fixture tests.
- Source documentation intentionally kept at preserved commit (see [source index](phase2/requirement-source-index-20261214.md)); current branch returns 404 for OP table/plan and 25/26 source links, preserved commit reads succeed for OP and 25 allocation. Use pinned [OP table](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/operations/operations-traceability.csv), [OP plan](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/operations/deferred-operations-management-plan.md) and [25 allocation](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/25-common-alert-module-allocation.md). Do not duplicate/reconstruct original source documents.
- Strengthened existing CI audit: exact 587 count, canonical SHA-256 over sorted ID/text pairs from pinned approved baseline; status/evidence updates and row order are intentionally excluded. Digest d8b4099846e985be05c2296fa97c7e509795ae5fa257d79c4af9e39ec5f94d04; new regression test checks text/ID/deletion detection and mutable evidence. Existing isolated UI workflow runs the audit. Mapping notes updated for all 587 rows without altering functional verification flags. Source-text comparison and structural tests are not proof of functioning features.
- Implementation commits cccc38e, 12d0868, a7354ca. New CI result to be read at actual latest head, not presumed.

| Stage | Partial | Unconfirmed | Superseded |
|---|---:|---:|---:|
| D1 | 1 | 10 | 0 |
| D2 | 55 | 27 | 0 |
| D3 | 0 | 50 | 0 |
| D4 | 3 | 223 | 1 |
| D5 | 6 | 49 | 0 |
| D6 | 12 | 50 | 0 |
| D7 | 24 | 12 | 0 |
| D8 | 10 | 0 | 0 |
| D9 | 54 | 0 | 0 |

Next: D10-2 per-requirement code/test evidence, first D1/D2 then D3/D4/D5, and D6–D9; prioritize current implementations before new work. Audit each requirement against original and acceptance criterion; record partial evidence and remaining gaps individually. D10 subsequent offline desktop/mobile, security/private vs shared, data provenance and failure/recovery checks, deployment readiness (no activation). These substep labels are execution organization, not newly approved scope.

Release gates unchanged: actual data permissions/connection, actual Supabase operations, real server durability and cross-user tests, real email provider/recipient/schedule, TEST deployment and final acceptance require explicit approval. No main merge, TEST deployment, actual DB change or email. OP-01–57 remains deferred after market prediction development/validation.
