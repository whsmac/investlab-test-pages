# D10 residual 22 — index source and calendar evidence (2026-12-15 KST)

Baseline 8517195378869f140b38f66c567f5ac171496a0d checked; previous UI 49321195603 and Pilot 49321195666 completed/success. No deployment, DB, email, live collector, paid service or private-data access.

## Evidence and current gaps
- Nasdaq official NDX history https://indexes.nasdaq.com/index/History/NDX offers a history download route; actual full date coverage and permitted use not established. FRED https://fred.stlouisfed.org/series/NASDAQ100 identifies daily close and copyrighted pre-approval category.
- FRED https://fred.stlouisfed.org/series/SP500 offers rolling 10 years, price index excluding dividends, prior written permission for reproduction. Does not satisfy 1990+ scope; no assumption that free public viewing authorizes redistribution, model use, or automated collection.
- Library metadata search located Cboe — S&P500 Historical Data.rtf (307593 bytes); original bytes/content, identity, period and rights not reviewed. No NDX/SPX CSV located by title search. This is not proof of absence. Existing prior artifact remains an uninspected candidate. No raw prices acquired or committed.
- Official Nasdaq notice https://www.nasdaqtrader.com/TraderNews.aspx?id=ETA2025-1 confirms 2025-01-09 closure. NYSE https://www.nyse.com/trade/hours-calendars confirms 2026-11-27 early close, therefore session, not closure. These two samples do not establish 1990+ calendar coverage, exact closing time or equal calendars for both indexes. No actual calendar generated in this increment.

## Implementation
Read-only comparison scripts/review-index-calendar-evidence.mjs uses existing candidate schema, exact dated exchange evidence, explicit outside-scope/mismatch/match, no promotion to verified calendar or model input. Evidence JSON docs/phase2/index-source-calendar-evidence-20261215.json separates source routes, missing coverage and rights, library candidate and sampled exchange dates. Tests use synthetic sparse calendar only, not actual calendar. Added to existing index audit test suite; no CI workflow or deploy config modified. No interpolation, index proxy substitution, source splice, actual backtest or forecasts.

## Trace and follow-up
52 unconfirmed / 534 partial / 1 superseded / 587 total retained; three data-lane IDs 22-29, 23-194, 23-198 receive evidence only, not implemented status. Next recover original candidate privately if available and allowed, review full source rights and actual file schema; compare independent calendar records including special closures, early closes and historical exceptions, then annual coverage audit. Continue official Treasury/Fed source preparation independently if index licensing or file access unresolved; request user involvement only where essential. OP-01~57 retained.
