# D6 Fed RSS metadata history — 2026-12-14 KST

Existing 587 management rows, 23-1~240 and OP-01~57 after D10 retained. Partial 21-3~6, 21-9~10, 23-239, 27-24~30; no requirement marked fully accepted.

## Implemented
scripts/phase2_fed_feed_history.py adds explicitly invoked local one-shot collection and logical append-only run history (JSON file atomically replaced, not a tamper-proof archive). Private directory outside Git working tree; exclusive lock with no automatic stale-lock removal, bounded history (10,000 runs, 100,000 rows, 20 MB), validation before network, SHA256 identity and version validation, separate prior metadata map per route. Missing items/empty feed and failed attempts do not delete past records or prior version keys. Changed title/publication metadata is not proof of a changed economic forecast. Failure in atomic replacement retains prior file. File timestamps, permissions of existing directories, host backup, external manipulation, and crash durability beyond atomic replacement require later operational review. No automatic retention/rotation, retry, scheduler, DB or notification. Clock before request used as conservative publication cutoff; completion separately recorded. No article contents or actual source data published. No live RSS access or actual source-schema confirmation this increment; prior XML web access failed. Explicit --fetch and --directory required, no user action needed for offline development.

Engine ba601bc62f6dbd3d3e4b74c6802468778d6c7b65; tests 59c833ea9e73c0ba01feb5926200a25d7364a3f2; dedicated CI 6290c2e9b6109cd648a7aecfe94f362ce7482398. All code read back. Seven new synthetic tests plus five original collector tests. Previous collector snapshot 9d63b96061bea7ac7239dbe6d6c54d6ebd804294: UI 49231208535, Pilot 49231208435, dedicated 49231208534 all completed/success. New history snapshot runs 49231767422, 49231767465, 49231767512 initially queued; final outcomes to be recorded after observation.

Next: controlled live source-schema verification if accessible, safe source-level retry/cadence, metadata persistence and D6 request linkage, SEC adapter. Private institution collection remains disabled pending rights. No main merge, TEST deploy, database changes, paid service or operational alerts.

## Observed verification

Dedicated history suite 49231767512 completed/success. Latest snapshot workflow status: 49231767512 completed/success; 49231767465 in_progress/pending; 49231767422 in_progress/pending. Synthetic tests only; no live RSS collection or operational verification.

## Request cadence increment

Under the existing local history lock, the live CLI now gates network requests by route: six hours after successful observations (including empty feed); transient HTTP/transport failures back off 1, 2, 4, 8, 16, then 24 hours; one minute minimum between requests across the three Fed routes. Access denial, rate limiting (unknown Retry-After), or unexpected format holds the affected route for manual operational review, without automatic retry or CLI bypass. Suppressed requests do not mutate history. No scheduled collector, external request, DB operation, model eligibility or deployment is enabled. These conservative intervals are provisional implementation choices, not published source quotas; an approved recovery mechanism and operational policy are still needed before activation. Six additional synthetic test cases; CI outcome pending.

## Cadence verification and local status exchange

Prior commit f0672471763f24fb90c5e63e1ca516a025706c76: all three push checks completed/success (D6 49234214169, isolated UI 49234214140, Pilot 49234214329). Previous history snapshot also all passed (49231767422, 49231767465, 49231767512).

Read-only local CLI --status (no route or --fetch) exports INVESTLAB_FED_STATUS_V1: per-route last observed status/time, distinct observed URL keys, request gate and next eligibility. No titles, article content or URL identifiers exported; no network, no write. Source routes are not independent institutions or verified forecasts. Screen 14 collection tab accepts the local JSON with consent, validates schema/timestamps/route IDs and displays separately from supplied acquisition jobs. Selecting another file or clearing consent discards the local summary. No automatic handoff, DB, live RSS validation, notification or model ingestion. Two Python test methods and one JS test added; new CI pending. CSV 587 rows retained, eight related IDs updated with partial implementation and earlier observed CI evidence; final acceptance remains incomplete. Existing source-level hold recovery and SEC adapter pending. No user action required for remaining development.

## Observed status exchange verification

Commit e82bfb3d99c51e80b26d35ffa78efabc91da6bfc: all four workflows completed/success, D5 49235286184, D6 49235286202, UI 49235286232, Pilot 49235286195. No actual external request or verified forecast. SEC follow-up: [checkpoint](phase2-d6-sec-submissions-checkpoint-20261214.md).
