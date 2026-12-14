# D5 observed history and scenario endpoints — 2026-12-14 KST

Canonical 587 management rows, 23-1~240, D4/D5/D6 parallel prerequisite work and OP-01~57 after D10 retained. Read exact approved 22-33~36,39~42 from docs/phase2/requirements/01-22-numbered-recovery.md. No final acceptance status advanced.

## Implemented partial scope

- 22-33~35 partial: src/analysis/phase2-long-history.mjs. Default previous one year + next three years, selectable previous 1/2 and future 1/2/3 years; separate from 3/6/12/24/36 month scenario target. Calendar-time axis, exact base-date cutoff, observed positive closes only, separate segments on explicit missing or >7-day gap using existing D4 parser. Missing trading-day calendar is not verified. No historical return values generated. Date range can include pre-2000 historical already-supplied observations; new acquisition policy remains 2000 onward.
- Existing long-risk-research.html, src/ui/phase2-long-history-panel.mjs, src/ui/phase2-long-scenarios-panel.mjs and responsive CSS. Explicit local Date,Close CSV, user declaration of source and rights, NDX/SPX scope, source/consent/ticker change invalidates imported data. In-flight file read invalidated on change. Local memory only, no external network, database or persistent storage. Actual source authenticity, rights, historical availability and calendar not independently verified. No account data.
- Exact observed base date and level must match entered scenario before drawing discrete target markers. No automatic substitution of earlier close, extrapolation, arbitrary interpolation, or invented future path. Missing, outside-range or mismatched assumptions are explained. Historical line and target point visibility independent; future dots are user assumptions, not verified forecasts. Real historical institution targets, actual model forecasts and their performance paths are not yet integrated. Future dashed line only when supplied/verified path exists, consistent with 22-33/35. 
- Graph implementation uses true calendar elapsed time rather than equal spacing by array index. Basic axis labels and point tooltips with textual status/detail; further full visual review and graph interaction enhancements pending. 
- 4 new synthetic history unit tests plus prior 5 scenario tests. New browser assertions exercise source consent, data gap, endpoint count, cutoff, 1/2 year selector, visibility, mismatched base, local clearing and horizontal overflow. 

## GitHub evidence

- Engine d09270104fd13f03eea24ec92670ec211d96d4fc, test 93190751d2bb13f936ac03d0a27e83520ab5a884, floating-point assertion fix 1755ee11e8c899e796155bdaf83cb8fcda008e62. Panel d78a1afc510b899284091a63cf9c536cfa756e0a, scenario integration 401779898f9db81d02ba85aa531680526137478a, HTML 2e4e19bd2fee96b48b0699b88dbe188eb664985a, CI 10b72c6aa1bdd2a8ebccef33e9f0aebd97933343, browser test 90aad5ad5d186ec6f9e4f219e583475e8950475a, responsive CSS 7b74cf46bcc95fe925deda0eef209438cc9e161d. Source files re-read.
- Dedicated run 49225986501 completed/success, actual job 151438403207 log 9/9 pass, zero fail/skip. Latest CSS snapshot dedicated run 49226026354 completed/success. Browser-test snapshot UI 49225993426 and Pilot 49225993360 completed/success. Targeted wave browser 49225993368 and final CSS snapshot UI/Pilot pending at this checkpoint; not certified until confirmed.

## Remaining

22-35~38 historical institutional and model targets, publication/target precision and revisions, actual outcome and performance comparison, 22-39 private holdings read-only history and cash flows, 22-40~42 version preservation and empirical tests, 22-43~51 regime evidence/direction/speed/transition, D4 risk timeline source integration and rate-cycle research, D6 institution/fallback. No actual market observations ingested this increment. No deployment, DB, automatic collection, notification or trading. No required user intervention.

## Final verification

Targeted wave browser 49225993368 completed/success including the new history assertions at 1280 and 390px. Final CSS snapshot 7b74cf46bcc95fe925deda0eef209438cc9e161d passed dedicated scenario checks 49226026354, UI 49226026415 and Pilot 49226026411. No empirical data or deployment claim.
