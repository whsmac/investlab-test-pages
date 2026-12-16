# Residual 711 — NDX local source recovery and exact 705/707 comparison (A-01)

## Source, scope and rights boundary

Existing user-uploaded `NASDAQ100.csv` (2026-12-10 upload) recovered from the user's saved files; earlier 605 access limitation no longer applies to byte availability. No new market data collection. Header `observation_date,NASDAQ100` matches the FRED series label, not independent authentication of provider origin. FRED describes NASDAQ100 as Nasdaq, Inc. daily closing index values (not seasonally adjusted), with Nasdaq copyright notice:
- https://fred.stlouisfed.org/series/NASDAQ100
- https://fred.stlouisfed.org/legal/ (personal/noncommercial educational use subject to third-party rights; permission needed beyond personal use).
Attribution: Nasdaq, Inc., NASDAQ-100 [NASDAQ100], FRED, Federal Reserve Bank of St. Louis. Copyright © 2016, NASDAQ OMX Group, Inc. Existing personal-file use only, not a license certification. No shared/automated/trading/model use, provider permission obtained or asserted. No raw prices, source hashes, derived series, outcomes or return/drawdown summaries are committed. No use of VIX/VXN, no expansion of Cboe scope. Original source copy unchanged.

## Exact analysis

Use the existing `import-fred-index-csv.mjs` normalized source and new strict adapter that preserves blank/dot as unavailable and rejects duplicate/unordered/weekend/invalid/nonpositive observations. Only recent window 2023-12-17–2026-12-09 is analyzed (776 input date rows, 747 numeric, 29 explicitly missing; zero duplicate/weekend rows in scope). No official session calendar inference or substitution.

Reuse unchanged 701 macro categories, 705 fixed 1/4/13-week exact reference outcomes and 707 fixed disjoint 2w+1 offset sensitivity, with the same existing H.4.1, H.10 and Treasury real curve inputs (2024-01-03–2026-12-02 Wednesday macro range). No tuned parameters or independent-sample claim. Completed outcome counts 143/131/97; fixed zero-offset 49/17/5. These are coverage counts, not financial results. Calculations and derived financial values remain private and offline.

Independent raw input parsing using Decimal plus exhaustive ordered price-pair drawdown (not the original running peak) independently confirmed 828/828 coverage, exclusion, outcome and phase checks. 13-week offset comparison still lacks sufficient group observations; shorter phases do not demonstrate a consistent adverse predictive association. This is retrospective descriptive analysis, not actual forecast validation or a trading rule.

## Remaining

Official session completeness, original identity and rights authentication, first availability, out-of-sample evaluation and existing yield discrepancy remain unresolved. NDX access recovered; data may not be used beyond the personal offline scope. Keep C/B items dependent on actual verified data/empirical validation pending. A-05–A-15 and all operating holds unchanged. Exact repository CI is synthetic only.
