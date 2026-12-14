# D5/D6 institution revision and local outcome research — 2026-12-14 KST

Canonical 587 management rows, 23-1~240, and OP-01~57 after D10 retained. Read canonical 22-33~42 and 27-10~32 requirements. No requirement marked fully accepted.

## Implemented partial scope

- 22-9~11,35~38 and 27-10,13~17,19~23 partial: src/analysis/phase2-institution-history.mjs. Reuses strict local V1 source-statement packet validation, preserves all supplied records and groups by provider group, institution, index, target precision/date, scenario, units and return baseline. First-supplied and latest-supplied are not proof of complete publication history. As-of excludes later supplied publication timestamps; publication range filters visible entries without relabeling first-supplied. Equal timestamp ambiguity excludes numeric revision and outcome comparisons; qualitative forecasts never converted to numbers.
- Local target outcome comparison requires exact target day and exact supplied observed close before UTC cutoff day, prior-day publication; return comparisons additionally require matching supplied baseline close dated before publication day. No month/year precision extrapolation, no prior-close substitution, no same-day availability assumption. Signed error forecast minus actual. This is a local descriptive comparison only, no independent source/vintage/rights or model-performance validation. No aggregate performance ranking, cross-group consensus, or lead/lag measurement implemented.
- Existing institution-outlook.html and src/ui/institution-outlook-page.mjs: publication window (all/1/3/6/12 months), per-group revision point chart on actual publication-time axis, text detail with source, previous change, local outcome/error. At most 20 histories displayed with explicit truncation note. Actual closes imported by separate local Date,Close CSV and consent/source declaration, index/source/consent changes invalidate data; no external requests or storage. Target selector unchanged. No future path or arbitrary interpolated values. UI does not yet overlay actual outcome as a chart line; outcome is in text details. Future comparison and D5 history overlay, full institution list/automatic collection/manual fallback, actual performance and source validation remain pending.

## Code and tests

Engine 7c75f69096fdf498ef9d57f253f041e174bc00c4; tests 6830b418bdec3cb2b7958944cbbe02fca114ed58; page 86a388ca62f13d946b4c786892a5355246c702a5; HTML 5298aef5f0d2e68b2a7e3240c64ac547e0530c50; CSS 80e2659709d3205d1961cbc3e600d9b286b9d288; workflow 7ddeb47c03fbc67fed78155b554693e4b7c00738; browser assertions c087259f752daaba5054f6985310310929883045. Same-day base close conservative gate 4504796a16e84d661cebba035f9533e991172f31, additional test 1c8c9f5e44dcbcfb315eebeb2683d284c1273b29.

Dedicated final run 49228615278 completed/success, job 151446973598: 21 tests / 21 pass / 0 fail / 0 skip (9 D5, 5 earlier institution, 7 new history). Synthetic fixtures only. Earlier browser snapshot Pilot 49228530817 success. Browser run 49228530743 and UI 49228530812, latest unit snapshot UI 49228615330/Pilot 49228615332 pending at initial checkpoint. No raw market data, automatic collection, DB/scheduler/email, main merge, TEST deploy or live performance claim. No user intervention needed for this increment.

## Final verification at checkpoint

Browser 49228530743 and UI 49228530812 / Pilot 49228530817 completed/success for browser snapshot. Final availability gate snapshot 1c8c9f5e44dcbcfb315eebeb2683d284c1273b29: 49228615330 completed/success; 49228615332 completed/success; 49228615278 completed/success. No empirical or operational validation implied.
