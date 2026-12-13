# D0/D1 implementation checkpoint — 2026-12-13

Requirements baseline: docs/phase2-confirmed-requirements-20261213 @ 20cbe138fd81f08d303b0f7ab551553a9731ff59. Both tracking and execution mapping contain 565 unique IDs in the same order. No requirement completion status changed. D0/D1 remain in progress.

## D0 regression
- Release pin 3e9e88f376dbdc5019208bf1e3ef74cefc59e9c7 compared to initial integration 591aa364abefa6d4b9029f35ce14c55788e0e597: ahead 1, behind 0, only 3 added files. Prior release push runs 48729726310, 48729726320, 48729726312 all success.
- Reused existing three isolated CI workflows; integration branch triggers added, no deploy permissions or publishing steps added. Pilot workflow includes both common contract tests. Changes: 8f9172cd7d1bbce24d4ce73694e601ea25101017, a788738391ef14a550fb8dd6381a3d014eadaa57, 63bf9777daa471fd239cb1238f45f74374e8e422.
- At test head 63bf9777daa471fd239cb1238f45f74374e8e422: pilot cross-module job success; UI existing Node test steps and syntax checks success; wave existing Node test step and syntax checks success. Run states at latest query:
  - Phase2 branch isolated Pilot regression (NO DEPLOY): completed, success; https://github.com/whsmac/investlab-test-pages/actions/runs/49114987212
  - Phase2 wave research isolated checks (NO DEPLOY): completed, success; https://github.com/whsmac/investlab-test-pages/actions/runs/49114987201
  - Phase 2A isolated UI checks: completed, success; https://github.com/whsmac/investlab-test-pages/actions/runs/49114987223
- Existing selected regression suites only; not a claim of every repository test, live DB RLS, real-data quality, or full browser acceptance. Local container cannot resolve GitHub host; no full clone available. GitHub connector used for repository reads/writes; isolated Node tests run on byte-identical copies verified by blob SHA.

## D1 common data vintage selection
- 3e6f82de208c97defa0cffe2a0a88080969a9d6a: src/analysis/phase2-vintage-selection.mjs; 4640828a11711a5c76d708a61b8ea36a0c414bdc: tests/phase2-vintage-selection.test.mjs.
- Partial implementation references: 14-2, 14-5, 14-6, 14-9, 20-12, 20-14, 22-40, 22-41, 24-22, 24-25. Selection checks source and version identity, explicit verified availability, publication, cutoff, numeric missing values, duplicate/version conflicts, latest-time ambiguity, and preserves original rows. Only numeric observed series with UTC date convention, not institutional target forecasts/events. Keeps sources distinct; cross-source deduplication is separate. Provenance flag is an input attestation, not independent proof or server authorization. Output always modelEligible:false.
- Reused researchAvailability and parseResearchInstant from initial common contracts; inspected existing short-environment-matching (unverified M2 descriptive inputs), local research bundle, forecast-record prototype, briefing-source-lineage and briefing-evidence. No existing engine rewritten or wired yet.
- Actual Node v22.16.0 local tests: 20/20 (10 initial common tests + 10 new vintage tests), zero failures. Four files' local git blob hashes equal connector-read hashes: common da4afccec915a64be25181024ee5f86c81b4ad3a; common tests c5ba55c723a91c7a136c4557466c514bac193d9d; vintage 4b53e345ecde05edb5888bcce03e5015602d1504; vintage tests be119915d2a8df66f392c1ec78f86aa2d621850a.
- Next: reconcile original 16 risk domains, 40 indicators and six model definitions with existing source, adapt provenance/vintage records to existing data pipelines without treating descriptive data as historical verified vintages, implement permission/storage contract and isolated RLS checks, confirm all CI browser results, then D2. No model weights modified; no final requirement verified/completed.
- Main, release, docs baseline, TEST deploy, Supabase, email untouched. OP-01~57 remains deferred until D10 validation and user notice. 
