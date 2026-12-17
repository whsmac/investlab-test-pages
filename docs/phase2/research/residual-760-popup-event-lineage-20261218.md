# Residual 760 — optional read-only anchor lineage in linked popups (23-93 partial)

- Approved 23-93 source docs/phase2/requirements/source-23-87-104-response.md, archive e9a64837146ea4385b7c68bc13b6221446610b2e blob 9430e6e54e2ed81e1c78a136672c66b5d692bc7a. Builds on 759 local canonical source/version lineage and 758 popup.
- Existing overview 8, pattern 9, long history 10 and forecast 12 popups optionally expose read-only canonical packet SHA-256 and event-content SHA-256 for selected local validated anchors. Source packet remains intact; selected event subset avoids hashing every event content; same input packet retains exact canonical hash, missing/invalid match remains unavailable; asynchronous results never update a closed/replaced dialog. Explicitly not source verification, file-byte hash, or permanent ID.
- Source/operational holds unchanged, no collection, persistence, registry, DB, model, actual alerts or deployment. 23-93 remains partial and 587 canonical, A132 B162 C193 D48, operational acceptance 0 unchanged. Syntax checked locally; exact candidate CI pending. Next assess 23-88 remaining graph coverage and local identity gaps without registry writes.

## Verification result

- Exact candidate 2979115b03d20004ce38874e00d85205776241d1, CI 50102198941, job 154476485638: 17 anchor/lineage unit checks and 5 actual-page Chromium tests (overview, historical, pattern, 2 forecast) passed. Matching canonical packet SHA-256 confirmed against supplied fixture; mobile view, type filters, original selection and reference regression passed. All permanent identity/persistence/real-source holds remain.
