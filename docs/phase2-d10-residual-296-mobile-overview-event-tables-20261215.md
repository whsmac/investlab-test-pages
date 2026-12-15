# D10 residual 296 — mobile overview and event table readability
Parent candidate 295 be7594c0a5fc296fa833468614573379eb53818a; sequential CI before linkage. Requirements 17-23/17-34. Two overview and seven event tables receive named focusable scroll regions, explicit mobile scroll hints, 16px text and 17px/48px event selection buttons. No calculation, column, price data, source or chart coordinate changes. Offline 320/390/1280 browser test checks existing stored overview row counts and synthetic event fixture, six follow-up windows, 16 domains and 40 indicators, no writes, visible table scroll/width and hidden table semantics. Actual device acceptance not performed. No source retrieval, DB, TEST, main, model, OP57, collection or delivery. Canonical status unchanged.

Reconstructed from unlinked candidate bd878133b068caab9f597d5d40433c27060b9ed2 after residual 294 CSS correction; unchanged implementation and test blobs; exact CI still required.

Pre-CI correction: existing #eventDiscovery and #edDetail table rules have higher specificity than the new class-only rule. Scope the 16px/9px mobile override to the explicitly annotated table wrappers under those IDs; no change to unannotated or desktop tables. Supersedes candidate 5367da6246614ff9422fd0b8eb2dd47df5e548b4.

Reconstructed from 53035cc39078f6a08439702449fef1d85fff3b11 on corrected residual 295 fixture; preserve 296 CSS priority correction and exact implementation/test blobs. Sequential CI remains required.
