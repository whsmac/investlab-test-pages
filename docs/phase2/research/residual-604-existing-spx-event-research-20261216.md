# Residual 604 — Existing SPX input, event engine offline research (2026-12-16 KST)

## Scope and rights
A-01 existing user-supplied local research only. No new acquisition, raw price upload, shared source file, derived price/return series persistence, model application, operational DB, production deployment, or source-rights upgrade. The original file title is Cboe — S&P500 Historical Data.rtf; the title is not independent provider authentication. Prior rights restrictions on price data retention/shared use are unchanged. This development record contains execution metadata and non-price regression checks only. Detailed computed research results remain in the private conversation, not a public data export.

## Actual offline execution
- Base development commit: 20804f94dfd991c86d597cce4e848a697c4388b2.
- Existing engine: `src/analysis/phase2-event-discovery.mjs`, Git blob `83e60f50583626a04c897301d0ddeaf61a08e815`. Read and executed the exact fetched module (ESM export markers stripped only to load pure functions in isolated JS). No source modification.
- User-supplied extracted text lines 12040–13105 read in two contiguous pages, 1,066 rows, 2022-09-13 through 2026-12-09. Date parsing, finite positive numbers, ordering and duplicate-date checks passed. No >7-calendar-day gap in the cleaned slice.
- Retrospective study cutoff 2026-12-09; 36-month study from 2023-12-09. Exclude the previously identified Sunday observation 2026-12-06 from the in-memory study copy without editing source; 1,065 retained observations, 313 warm-up rows and 752 study observations. No official exchange-calendar certification for the full interval. No missing-session imputation.
- Independently calculate all ten window/threshold combinations: windows 1/3/5/10/20 supplied observations, thresholds 3% and 5%, both directions; use endpoint return, merge overlapping return intervals within direction and within each profile; compare independent counts, coverage and clusters with existing discoverMoves implementation. All ten profiles matched: both direction counts, both cluster counts, and eligible denominators. Cross-profile counts must not be summed as independent events.
- Independently calculate SMA20/60/120/240 intersections from sufficient warm-up, then compare direction counts with existing movingAverageEvents. All four periods matched. 5-observation confirmation and 20-observation forward summaries calculated separately with right-censoring; not a predictive validation.
- Raw-versus-clean sensitivity: two of ten threshold profiles changed by one hit each when Sunday observation included; all four SMA direction-count profiles unchanged. This demonstrates why unverified non-session rows must not be treated as a trading observation. Earlier discovery of the Sunday row is not claimed as new.
- Existing module flags calendarVerified=false, modelEligible=false. No actual operational acceptance, forecast performance claim, new model training, causality claim, or trading recommendation.

## Requirements evidence and limitations
Supports local empirical subcriteria for 23-37, 23-39, 23-43, 23-45, 23-48, 23-134. Do not promote complete requirement status from this single SPX sample. NDX, exchange-calendar completeness over full study period, independent original-source and usage-rights verification, event cause classification and user acceptance remain separate. No changes to canonical 587-row trace or development-completion counts in this candidate.

## 27-24 existing source recovery review
Existing user-provided December 13 text copies describe 26 numbered reports, a BlackRock supplemental chart, and 23 institution/business-unit names. Existing registry already preserves that provisional provider classification; do not create 26 fabricated institutions or assume report titles/URLs. Searched available conversation/library records and inspected candidate images without locating the original numbered list. Exact original list matching remains 0/26; no external retrieval, no duplicate registry implementation, no approval request at this stage. Reuse existing records if original list becomes available.

## Next
Run exact-candidate event discovery regression and 587-row audit. Store only verification references in the development ledger after success; retain unresolved data/rights and operation gates.
