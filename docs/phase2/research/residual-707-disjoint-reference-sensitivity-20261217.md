# Residual 707 — disjoint reference/outcome sensitivity (A-01, 2026-12-17)

## Decision and scope

This addresses overlapping reference and future-outcome windows in residual 705, not a new model or a new data source. Reuse only the same prior local supplied H.4.1, H.10, Treasury real-curve files and supplied SPX-labelled extract; exact Wednesday 2024-01-03 to 2026-12-02 macro range, no new collection. The previous explicitly identified weekend observation is excluded from the analytical copy only, as in 705.

For each unchanged 1, 4, and 13-week 701 category and 705 outcome, every phase uses a fixed stride of 2w+1 weeks, origin = first possible macro endpoint. This makes the entire backward lookback plus forward outcome interval strictly disjoint within each phase, including endpoints. Offset zero is the declared primary phase; all other offsets are sensitivity checks, never combined as independent observations, ranked, or selected according to outcome. Missing observations, incomplete outcomes and exact endpoint guards retain their original phase; no substitute dates or shift of the schedule. Cross-phase windows may overlap, and even within-phase disjoint windows do not establish statistical independence.

## Local verification

- All 3, 9, and 27 offsets partition the original 705 endpoints and exclusions without loss or duplication. Full completed windows: 143, 131, 97; fixed zero-offset completed samples: 49, 17, 5. These are observation counts, not market data.
- Independent raw-input Decimal comparison used separately parsed original H.4.1, H.10, Treasury and supplied price observations, plus exhaustive ordered observed-price-pair drawdown rather than running peaks. 765/765 phase, count, exclusion and median-outcome checks agreed with the exact rational implementation.
- The 13-week phase comparison lacks sufficient group observations for meaningful comparison. The shorter phases do not supply consistent evidence that the joint category predicts adverse outcomes. Phase sensitivity is descriptive; no hypothesis significance, threshold fitting, actual forecast score, or trading rule is claimed.
- The private report with price-derived numerical outcomes and the input series are not committed or distributed. Repository verification uses synthetic inputs and aggregate-neutral logic only.

## Remaining

Source/rights, official exchange-session completeness, first availability, independent NDX comparison, out-of-sample testing and the existing disputed yield-data reconciliation remain open. The 705 overlapping summary is retained; this sensitivity does not override it or promote a whole requirement by itself. A-05–A-15 remain unchanged. No raw VIX/VXN data, derived product, trade use, actual portfolio, DB, deployment, email, collection automation, model application, main merge, operational change or OP-57 action.
