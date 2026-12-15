# Residual 605–606 — Existing-source access and descriptive event follow-up (2026-12-16 KST)

## 605: NDX existing file availability
Existing user-uploaded NASDAQ100.csv was located in file inventory. The prior 2026-12-10 handoff recorded its SHA256, native header, date range 1986-01-02–2026-12-09, 10,678 dated rows, 10,316 valid positive closes, 362 missing and sorted unique dates. Current raw read and authorized container materialization failed; no current recalculation, hash recheck, or new source acquisition. The earlier result is historical evidence only. Do not substitute VXN, QQQ, or an estimated NDX series. NDX/SPX matched-period comparison is pending access to the existing permitted source. Other development can continue without it.

## 606: SPX follow-up actual local computation
A-01 offline existing-data scope only. Same user-supplied SPX extracted-text slice as 604 (lines 12040–13105), same Sunday observation exclusion, same 36-month ending 2026-12-09, 752 retained study observations and 313 warm-up observations. No original raw price or derived return series uploaded to GitHub, no cloud storage. Source identity, all exchange dates, research reuse and sharing rights are not upgraded.

Loaded the exact existing `src/analysis/phase2-event-discovery.mjs` module (blob `83e60f50583626a04c897301d0ddeaf61a08e815`, export markers stripped only for isolated pure-function execution). Used `discoverMoves` for 5-observation cumulative ±3% events, one anchor at first detected hit per overlapping same-direction cluster; used `movingAverageEvents` for SMA20/60/120/240 up/down crossing events. Compared each group with every eligible observation date as a descriptive unconditional reference, not a matched causal control.

For 1/3/5/10/20/60-observation follow-up, computed completed count, right-censored count, positive/negative count, mean, median, and mean within-window maximum drawdown (peak starts at anchor close). Censored events are excluded only from that horizon's outcome statistic, not the event count; no synthetic fills. Event follow-up arrays matched the reference-date followEvent arrays for all event anchors. Computation used no later values than the file cutoff. The retrospective clusters and overlapping forward windows are not independent samples or a prospective trading rule.

Detailed results are retained only in the private conversation; this repository record includes methodology and execution/coverage metadata rather than price or return series. NDX unavailable, so no two-index comparative claim. Small long-MA samples, overlapping returns, a single recent market regime, unchecked official calendar completeness and source restrictions prevent predictive or causal inference. Existing engine flags remain calendarVerified=false and modelEligible=false.

## Requirement evidence
Partial empirical evidence only for 23-37, 23-42, 23-48, 23-134. No promotion to completed requirement. Source/rights and user acceptance gates remain; the 587-row canonical trace is unchanged. 605 file access blocker is specific to this research input; other B-group feature gaps may proceed.

## Verification
Run exact candidate event-engine regression, requirement audit and metadata-only diff check. No model application, TEST deployment, main merge, operating DB changes, recurring collection, new external data acquisition or rights change.
