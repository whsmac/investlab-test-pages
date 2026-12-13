# D1 registry, integration and isolated security checkpoint — 2026-12-13

Requirements baseline: docs/phase2-confirmed-requirements-20261213 @ 20cbe138fd81f08d303b0f7ab551553a9731ff59. 565 approved rows unchanged; no final acceptance status advanced. OP-01~57 deferred until D10, user notice retained.

## Approved registry and existing engines
- Original requirements source-14-2-pilot-40-indicators.md: all 40 names, sources/codes as written, update cadences and 16 domain names transcribed directly into phase2-core-indicators.mjs (d7ab2dad082e5b74a6a3618e8e318a5c68c22). Domain counts [5,4,3,3,2,3,2,2,2,3,2,2,2,1,3,1]. Local IDs I01-I40/R01-R16 are implementation keys only.
- coreIndicatorCoverage reuses selectObservationVintages; unavailable, ambiguous sources and review-only coverage distinct, riskScore null, modelEligible false. No verified real-data coverage claimed. 14-1/2/6/9 partial.
- source-16-confirmed-proposal.txt lines 275-295 and 24-1/2: six approved initial research model profiles A-D/E-F, weights as written. phase2-model-definitions.mjs (7316e48f8939c4499f244a7116224cb1034e9bf8). Existing model-review v1-v5 retrospective benchmark versions not equated with profiles.
- Existing assets/long-risk-domain.js uses 10 domains and 21 tracked items, retained; separate from approved 16/40 registry. Existing wave-factorial.mjs A-D policy equals approved initial A-D configurations, not proof of predictive performance. E/F not connected to local factorial engine; no fake outputs or reweighting.
- Integration into existing local-market-snapshot.mjs: 4f5ea89e21c0ed6732e3476eca087fd848b71182, 352fc31c47f5baf6f8a9874ee72d18ddb449b369, 7b614eea30e2c06a39eef3ce90773d46cec95cf6, 921faa2c30a13f59fca3bade23647ed40e862c37. Existing validated local prior-session context reused: VIX and 10y yield are descriptive only, M2 YoY is related metric not approved M2 level. No fake observation or publication timestamp, zero verified vintages from legacy bundle. Model inventory shows 4 matched configurations, 2 unconnected; all modelEligible false. Existing algorithms, output paths, user data and live alerts unchanged.
- New Node tests: 8 registry/coverage/model tests + 1 local-snapshot integration test, alongside previous 20 common tests. Tests committed 3f4fa63422deb72199c6b4c2b6326de101ebeb97, 921faa2c30a13f59fca3bade23647ed40e862c37; CI added 2947214e5a8f8d25ba13b72b5c21d45402fbdc66.
- Regression at 921faa2c30a13f59fca3bade23647ed40e862c37: Pilot success (49115652862), wave/local snapshot success (49115652856), UI success (49115652865), including selected Node and browser suites. No full repository/live-data acceptance claim.

## Read-only TEST project catalog audit
- Queried metadata only in connected project named investlab-ledger-test, no personal record content, identifiers, secrets or DB writes. Public 12 tables and inspected storage 10 tables RLS enabled.
- Existing personal ledger/strategy/simulator/quote tables: own-row policies; active_member_session_required is RESTRICTIVE, not permissive OR. Pilot phase2 documents owner-only (existing owner registry/session helper). Personal research files own-row policies. Metadata is not actual cross-account end-to-end authorization proof.
- Existing import_batches restricted by dataset_type check to market_price/quarterly_financial; active registered users read metadata. File names/notes are free text, must remain free of private account data. No personal import content inspected, no exposure asserted. Review actual usage before expanding shared features.
- No shared research table among inspected public tables; existing private tables must not be converted to globally shared.

## D1/D2 shared text storage candidate
- Approved 25-14~23, 17, 24-29: common research entries/link table candidate under docs/phase2-sql-review (NOT in migrations). Uses existing active membership helper signature (metadata confirmed), auth.uid, server-assigned IDs/author/time, RLS forced, authenticated active members read, own append only, no client UPDATE/DELETE, links only own derived entry to earlier source. No change to private tables.
- Files: shared-research-text-rls.sql 7a0d0c8d17eacbafaa7e5b565e37e3e7339feecd; isolated synthetic fixture c7b2d52fd77727498a578abafaff205814c3db8d; CI e51a9b8a153ac8242ab1c8dcfe2da9e32c09a62e.
- PostgreSQL disposable fixture success job 151085805444/run 49115847553: active A/B cross-read, feedback/copy links, no cross-account private fixture read, denied UPDATE/DELETE/forged author/time, no forward link, inactive/missing uid/anon denial. Fixture membership helper is a stub; actual Supabase membership, API grants, storage and real cross-account sessions still require isolated integration checks before DB migration. Text-only candidate: attachments, privacy confirmation, transactionally enforced lineage, moderation/account lifecycle, search/UI still pending.
- Latest code commit CI status at query:
  - Phase2 shared research RLS fixture (NO DEPLOY): completed, success; https://github.com/whsmac/investlab-test-pages/actions/runs/49115847553
  - Phase2 branch isolated Pilot regression (NO DEPLOY): completed, success; https://github.com/whsmac/investlab-test-pages/actions/runs/49115847507
  - Phase 2A isolated UI checks: completed, success; https://github.com/whsmac/investlab-test-pages/actions/runs/49115847499
- Supabase RLS official guide reviewed; changelog markdown inaccessible in web fetch. No Supabase schema changes, no migrations applied, no emails, no TEST publishing, no main changes.

## Next
D1 remaining: verified source adapters and collection coverage/rights, real point-in-time validation, existing data pipeline integration, security schema integration test/backup before authorized DB change. D2: common entry/feedback/copy UI, final seven-module navigation, KST alerts. Do not mark requirements complete, do not request repeated design approvals. No user action needed at this checkpoint. Approval gate is actual DB migration or external paid/mail activation where required; D10 before TEST deployment. OP-01~57 reminder remains.
