# Residual 757 — independent graph event-type visibility

- Requirement 23-90, approved source docs/phase2/requirements/source-23-87-104-response.md, archive e9a64837146ea4385b7c68bc13b6221446610b2e, blob 9430e6e54e2ed81e1c78a136672c66b5d692bc7a. Builds on 515 and 756.
- Display-only per-chart type controls (NDX/SPX overview, pattern and long-risk historical overlays, event discovery main/monthly/detail/specialist, forecast view). Typed marker parts filtered before grouping; mixed references recomputed from visible members. Untyped extrema and research series preserved. Master visibility and existing research filters remain independent; no new storage or research/data changes.
- Local syntax checks and 8 unit tests passed; exact candidate browser CI pending. Development ledger not promoted until exact candidate and audit pass. Approved holds unchanged: no collection, DB, model, actual operations, email, TEST deployment, main or OP57. 23-88/91 remain separate.

## Verification result

- Initial candidate c1f4c4fa145c74c9ac2b3b184d5b0b1b6d1e8764: 50031763389 success (8 unit + 8 page tests). Additional opened-record check on intermediate e6ffec3cbbc6424d14cc6e76869e46d3ddb6eafb failed in 50032101859: long-history rendering clears the list before repaint. Corrected reference state through intermediate empty review and cleared on packet reset.
- Exact corrected candidate 03438a7c263553ae9ed59784b98001f2864202b5: run 50032500956, job 154233609574, all steps passed (8 unit + 8 actual-page Chromium tests). Test data fictional/isolated. Actual physical device and real data acceptance not claimed.
- 23-90 development verified subject to final ledger audit; 587 canonical unchanged; A131 B163 C193 D48; operation 0. Keep all existing A-05–A-15 holds. Next 758: 23-91 remaining linked-graph research record popup (scope/identity preserved); 23-88, 23-93 and held operations not promoted.
