# Residual 757 — independent graph event-type visibility

- Requirement 23-90, approved source docs/phase2/requirements/source-23-87-104-response.md, archive e9a64837146ea4385b7c68bc13b6221446610b2e, blob 9430e6e54e2ed81e1c78a136672c66b5d692bc7a. Builds on 515 and 756.
- Display-only per-chart type controls (NDX/SPX overview, pattern and long-risk historical overlays, event discovery main/monthly/detail/specialist, forecast view). Typed marker parts filtered before grouping; mixed references recomputed from visible members. Untyped extrema and research series preserved. Master visibility and existing research filters remain independent; no new storage or research/data changes.
- Local syntax checks and 8 unit tests passed; exact candidate browser CI pending. Development ledger not promoted until exact candidate and audit pass. Approved holds unchanged: no collection, DB, model, actual operations, email, TEST deployment, main or OP57. 23-88/91 remain separate.
