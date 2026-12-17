# Residual 759 — offline event-anchor version lineage (23-93 partial)

- Approved 23-93 source docs/phase2/requirements/source-23-87-104-response.md, archive e9a64837146ea4385b7c68bc13b6221446610b2e blob 9430e6e54e2ed81e1c78a136672c66b5d692bc7a. Existing scoped NDX/SPX and local candidate keys retained; actual durable event registry identity and version lineage across modules not yet verified.
- Added isolated offline comparison of explicitly supplied validated event packets, using existing canonical SHA-256 packet fingerprint. Distinguish exact packet/content, same content in revised packet, same-key content conflict, new candidate and not-in-current-packet; never merge/relabel/delete records automatically. Preserve original input. Research rows from 2000 onward; full original packet hash is an integrity check, not pre-2000 research. No source or first-availability verification; permanent ID null.
- No persistent registry, DB, actual data, deployment, model or source acquisition. 23-93 remains partial. Exact candidate unit and requirement audit pending. Next safe work: connect optional local read-only lineage evidence to shared candidate inspection without creating permanent IDs, then review broader identity coverage; operational permanent registry requires explicit agreement under existing holds. 587 canonical, A132 B162 C193 D48, operational 0 unchanged.

## Verification result

- Exact candidate 86797d5927594f5a0bff7f921492330deb27c385, CI 50034306818, job 154239814436: 16 anchor/lineage unit tests (5 new), 25 audit tests and canonical audit passed. No browser/UI integration claimed. Same scoped key is never accepted as permanent identity by this helper. 23-93 remains partial; A132 B162 C193 D48, canonical 587, operation acceptance 0.
