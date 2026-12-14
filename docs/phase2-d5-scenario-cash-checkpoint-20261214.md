# D5 long-horizon scenario and cash-allocation research — 2026-12-14 KST

Baseline: 587 approved tracking rows, 23-1~240, 16 risk domains / 40 indicators / 6 research model definitions; OP-01~57 remains after D10. Continue D4 data preparation independently of D5 offline work; no accepted requirement removed or marked fully delivered.

## Implemented increment

- Read canonical requirements/01-22-numbered-recovery.md from docs/phase2-confirmed-requirements-20261213 (blob 16bdb8353040e68db200b6fe36e86493cc4064a7). Requirements 22-3~5,13~15,23,25,28 partial: src/analysis/phase2-long-scenarios.mjs. NDX/SPX only, 3/6/12/24/36 calendar month horizons with month-end clamping. User assumptions for optimistic/base/pessimistic endpoint returns, validated ordered assumptions. Missing values remain null; no interpolation, probability, market-regime classification or autonomous forecast.
- Cash allocation comparison uses explicit total/cash/target cash percent and separately supplied aggregate risky-asset return. Fixed initial cash allocation, cash return zero, identical risky-asset return for old/new allocation, no taxes, transaction cost, interest, FX, leverage path, holdings-level risk or drawdown calculation. Reports original/new ending values, cash change, profit difference and portfolio return in engine. Upside opportunity cost and downside loss reduction evaluated under same assumptions. No investment instruction or automatic trade, no inference of TQQQ return from NDX. User-supplied numbers are hypothetical, not fetched account balances.
- Existing long-risk-research.html top section + src/ui/phase2-long-scenarios-panel.mjs + responsive assets/phase2-long-scenarios.css. Five horizons, three assumption pairs, optional index level and cash comparison. Blank default; explicit manual calculation. Index/base date/horizon changes clear prior scenario assumptions; date/index changes clear prior level. Input change clears stale output. Reset clears values. Status current regime held unknown; no actual risk level, forecasts or account connection. Existing risk summary, wave, local comparison, navigation preserved. In-memory DOM inputs only, no storage/network.
- Unit tests include horizon date clamping, endpoint and cash results, missing values, full/zero cash, invalid inputs and no leverage proxy. Browser assertions added for 1280 and 390px: actual table values, horizon reset, blank assumptions, no overflow, local clear, no external requests. No empirical validation.

## GitHub evidence

- Engine 6646be3431498f2d6d85dd8a68f84931daba8f66; unit tests 2c0228fa705f7a3e890015ce16b257117f57d08d; panel 9442e495a57e8cb507c1930939de66fc3a16f55f; HTML f8e0c1e0ec858fdfa003253685631c09ccb3662f; CSS a1cd58c908a97f20e4b3f67528cdc838d34282f7 and HTML style link 39e13a50d316f699c82a739be4036a8b2961fd79; browser test b04a738b461bb199853e240e374b6716af3544dc; CI a6e1f1059e84a69c5f8a0cda955b105432afb30b. Source files re-read.
- Dedicated run 49225066602 completed/success, job 151435369438 logs 5 tests / 5 pass / 0 fail / 0 skip. Pilot 49225066444 completed/success. Targeted browser 49225062050 and UI 49225066442 not yet confirmed at initial checkpoint.

## Remaining

D5 observed history plus actual evidence-backed endpoint scenario display, market-regime evidence and transition method (22-43~51), 16/40 data linkage, historical institutional and model results, actual read-only private holdings integration, path-dependent leverage/FX/asset-specific simulation, recovery and phased purchases, strategy validation and versioning. D6 institution collection/fallback and D4 original-source adapters/risk timeline and rate-cycle research remain open. No actual market data used this increment, no source permissions or availability certified, no DB/scheduler/email, main merge or TEST deploy. No user intervention required for current development.

## Final browser and regression results

Wave browser 49225062050 completed/success, including D5 new assertions at 1280 and 390px. UI 49225061974 and Pilot 49225062125 success for browser-test snapshot; UI 49225066442 and Pilot 49225066444 success for final dedicated-CI snapshot a6e1f1059e84a69c5f8a0cda955b105432afb30b. Dedicated scenario run 49225066602 passed all five tests. No production deployment or real-market performance validation implied.
