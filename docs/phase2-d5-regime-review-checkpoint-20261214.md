# D5 market regime evidence and risk dynamics review — 2026-12-14 KST

Canonical 587 management rows and 23-1~240 retained. OP-01~57 remains after D10. Read approved 22-43~51 exact rows, canonical requirements blob 16bdb8353040e68db200b6fe36e86493cc4064a7. No final acceptance status advanced.

## Implemented partial scope

- 22-43~49 partial: src/analysis/phase2-regime-review.mjs and local JSON contract INVESTLAB_REGIME_LOCAL_V1. Explicit supplied candidate from five regime classes (growth/overheated/slowing/recession/recovery) or null, NDX/SPX, methodVersion and exact as-of time. No automatic classification, fixed cycle ordering, operational score, model use, confidence probability or future transition. The seven strategy research regimes remain separate and pending; no mechanical trade recommendation.
- Research evidence: exact eight approved grounds, supplied improvement/worsening/unchanged/mixed opinions, source/note, publication and availability timestamps at or before assessment. Unique ID and unique index/method/timestamp slots; conflicting slots rejected rather than overwritten. Missing and opposing directions displayed. Input attestations not independent source verification. No mapping from 16/40 risk observations to a directional opinion or score yet.
- Comparable supplied score series only within same ticker and method version. Risk level, signed change, per elapsed calendar day rate, difference from prior rate, observed same-direction span and same-candidate span; null scores break comparisons. Candidate change is an observed difference in supplied records, not a confirmed regime change or leading signal. Spans between supplied records do not prove continuity or actual regime duration. Examples 25→65 over 10 days = +4 points/day and 95→65 = -3 points/day. No raw scores generated.
- New top section in long-risk-research.html with src/ui/phase2-regime-panel.mjs, responsive CSS and local consent JSON import. Candidate list, evidence table, direction/rate/span, fixed 0–100 chart of supplied score points with no interpolation, last two years of input history. No persistent archive; input cleared on consent withdrawal. Default actual regime is unknown. No connection to actual account, alerts, or real market data. Current regime classification and decision method validation, concept cycle visual beyond category list, leading indicators, confidence calibration, immutable history/real vs simulated results, strategy linkage (22-50/51) remain pending.

## Code and verification

Engine 0cb8914a70fb46772a53ef79490a28cf6f0d9df2; tests e47332c8d19e66c082c5eab2f87847d5bfa74475; panel 133a901c8d976c9a161b3b1037e7171c1091ebf4; HTML 100277259b503eb05f3a31be67fb81dc176ba13e; CSS c0712ff84e7f0a249258ef7a670102d7a8f (superseded by 52e9090c3144ab48491cb87feff0a560102d7a8f); dedicated workflow 1fdfc544b8173fbfba8aa024e472d2af536244fb; initial browser tests 0c11348ef8d007b6a6f8d3bc5151f26bc987a9d5; graph 53e72905a502ee9a6609f16c002df9fad1c290cf; final browser tests 6fac8aa6ec0241edec452b4f852f2a44d654b40f.

Dedicated run 49229290066 completed/success, log job 151449154686: 26 tests / 26 pass / 0 fail / 0 skip (21 earlier D5/D6 and 5 new regime). Final graph CSS snapshot 52e9090c3144ab48491cb87feff0a560102d7a8f: dedicated 49229374428, Pilot 49229374343, UI 49229374436 all completed/success. Final targeted browser 49229381061 and associated UI/Pilot not yet confirmed at initial checkpoint. No empirical data, model approval, DB changes, scheduler/email, main merge or TEST deployment. No required user intervention.

## Next

D6 registered source monitoring and manual acquisition requests; D4 data adapters and vintage-aware timeline links; D5 actual evidence mapping, transition/counterexamples and regime history archive/performance. Preserve 587 baseline and OP sequence.

## Final verification

Final browser snapshot 6fac8aa6ec0241edec452b4f852f2a44d654b40f: targeted browser 49229381061, UI 49229381087 and Pilot 49229381072 all completed/success. Browser includes regime evidence/score chart and consent clear assertions at 1280px and 390px. No real market data or live risk approval implied.
