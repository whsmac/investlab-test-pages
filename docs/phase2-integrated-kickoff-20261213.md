# Phase 2 integrated D0/D1 kickoff — 2026-12-13

Requirements baseline: docs/phase2-confirmed-requirements-20261213 @ 522d1d371f4a3ea973f9e1e09732ad73e9baa89e (565 rows). Plan: docs/phase2/integrated-development-plan-20261213.md on that branch.

D0 corrected source baseline: main @ 77b81806a0b1033749f49525e899c4c767a16919 contains deployment controller and only 11 blobs. Its .github/workflows/test-yahoo-pages-deploy.yml explicitly pins checkout to 3e9e88f376dbdc5019208bf1e3ef74cefc59e9c7. Actual implementation branch feature/phase2-integrated-implementation-20261213 starts from that pin (1030 blobs). The separately created feature/phase2-integrated-20261213 remains a controller baseline, not the implementation branch. Existing publisher, main, gh-pages, DB and email settings not changed. Do not publish from either branch before integrated checks.

Comparison: UI revision 8fcad6e12c099e00c86a3902b32ee9f971df5a4e diverged (126 ahead, 6 behind, 300 returned changed files); do not wholesale merge. Strategy fix 3d8482589d9a5d8213b190051c4493c00d15d0d6 is ancestor of pinned release (1 behind). Short/long/UI candidates require file-level revalidation. Existing phase2-date-axis helpers are retained. Actual backup and baseline regression still required before deployment.

D1 initial isolated implementation: src/analysis/phase2-common-contracts.mjs; strict trade-session labels (18), NDX/SPX selection (05), explicit timezone instant and point-in-time availability gate (20/22/23/24/27). No fabricated period data; unknown vintage excluded, publication vs availability checked. It is not a complete model, validator or UI integration. 10/10 pure function checks passed in isolated JavaScript execution of the function definitions before commit. Equivalent node:test cases added; full Node suite and integration tests have NOT run. No existing feature modified. Next: verify actual regression baseline, compare candidate files, connect shared contracts to data pipelines and common UI. Do not mark any requirement complete yet.

OP-01~57 deferred until 7 modules developed and validated, notify user at completion as recorded in plan.
