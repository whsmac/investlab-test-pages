# Residual 776 — forecast performance expanded candidate context (2026-12-18)
- Local phase 2 performance view: independently compare the complete supplied NDX/SPX observation prefix against an explicitly uploaded expanded candidate reference.
- Restrict reference record to selected forecast review end date and previous Korea calendar day; chart zoom changes only the display projection. Actual observed dates only, independent marker lane; forecast points are never substituted for actual observations.
- No change to the forecast series, model calculation, performance statistics, existing event anchors or error associations. Reference hash matching does not establish the source, existence in real time, candidate discovery condition, cause, or prediction performance.
- Loading/replacing forecast data or withdrawing its consent also revokes the candidate reference and clears markers; no network/data persistence or operational change.
- Synthetic desktop and mobile Chromium regression plus existing forecast performance and expanded candidate pattern tests. No live source, TEST deployment, database writes or model promotion.

- Initial candidate 29d64e3cddf96249823f48858041b6b836e7216d (CI 50165994291): expanded forecast regression passed, legacy test failed because its broad marker selector matched both independent panels. Scoped the legacy assertion to its original panel and added explicit independent-filter assertions; no production implementation bypass.
