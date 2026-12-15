# D10 residual 316 — per-indicator episode provenance (conditional draft)

315 candidate 4cdc4b6fa84381cdbf5ea0b357a1fbe50bf1345a not yet linked; exact CI must pass first. Requirement 19-16 specifically asks to connect date, original reference, availability and missing states across 16 domains. Reuse existing risk timeline snapshot values and declared vintage metadata; show 40 indicator rows in folded details at each selected episode date, including unavailable/stale, never treat stale as current value. No duplicate risk scoring, auto alert, source authentication or new retrieval. Add unit checks and populated browser risk fixture with future record excluded. Draft tests not executed; actual source/empirical validation remains pending. No operational changes.

Independent fixture test detected a future-record-count leak in the initially projected excluded counts, changing the existing historical-prefix equality test. Removed excluded counts (not needed for UI); actual missing/stale status retained. No future evidence counts or values are projected. Re-run fixture-only tests required. Browser actual URL validation remains pending.

## Candidate promotion after 315 verification

315 exact candidate CI 49503812821 completed successfully (4/4 jobs, 179/179 steps); development ref updated with expected prior HEAD and reread. 316 browser assertion now selects direct episode summaries only, excluding nested indicator summaries; retains 40-row empty/populated checks, historical prefix invariance and future-value exclusion. Completion ledger records 315 verified subcriteria, not full requirements. 316 exact CI pending; no new collection or operational action.

## Exact CI correction

Run 49505232367: three jobs succeeded; general browser regression failed at a single indicator assertion: existing fmt uses maximumFractionDigits:3, so expected text is '15', not '15.000'. Preserve display convention and all provenance, missing-state and future-exclusion assertions; correct only exact displayed-value expectation. Repeat exact full CI before integration.
