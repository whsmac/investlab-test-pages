#!/usr/bin/env bash
set -euo pipefail
# Guard against use on a real DB; this is the ephemeral CI service.
[[ "${PGHOST:-}" == "127.0.0.1" && "${PGDATABASE:-}" == "investlab_fixture" && "${PGUSER:-}" == "postgres" ]] || { echo "disposable fixture required"; exit 1; }
psql -X -v ON_ERROR_STOP=1 -f tests/sql/weekly-bound-concurrency-setup.sql
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
reserve="select (investlab_weekly_review_private.reserve_bound_review('00000000-0000-0000-0000-000000000001',report_id,report_version,scheduled_at,byte_hash)->>'reserved')::boolean from investlab_weekly_review_private.prepared_originals;"
psql -XAt -v ON_ERROR_STOP=1 -c "$reserve" >"$tmp/r1" & a=$!
psql -XAt -v ON_ERROR_STOP=1 -c "$reserve" >"$tmp/r2" & b=$!
wait "$a"; wait "$b"
[[ $(cat "$tmp/r1" "$tmp/r2" | sort | tr '\n' ' ') == "f t " ]]
[[ $(psql -XAt -v ON_ERROR_STOP=1 -c "select count(*) from investlab_weekly_review_private.bound_attempts") == 1 ]]
dispatch="select (investlab_weekly_review_private.check_dispatch_review(attempt_id,byte_hash)->>'dispatchReviewed')::boolean from investlab_weekly_review_private.bound_attempts;"
psql -XAt -v ON_ERROR_STOP=1 -c "$dispatch" >"$tmp/d1" & a=$!
psql -XAt -v ON_ERROR_STOP=1 -c "$dispatch" >"$tmp/d2" & b=$!
wait "$a"; wait "$b"
[[ $(cat "$tmp/d1" "$tmp/d2" | sort | tr '\n' ' ') == "f t " ]]
[[ $(psql -XAt -v ON_ERROR_STOP=1 -c "select count(*) from investlab_weekly_review_private.bound_attempts where phase='dispatch-reviewed'") == 1 ]]
settle="select investlab_weekly_review_private.settle_bound_review(attempt_id,'uncertain') from investlab_weekly_review_private.bound_attempts;"
psql -XAt -v ON_ERROR_STOP=1 -c "$settle" >"$tmp/s1" & a=$!
psql -XAt -v ON_ERROR_STOP=1 -c "$settle" >"$tmp/s2" & b=$!
wait "$a"; wait "$b"
[[ $(cat "$tmp/s1" "$tmp/s2" | sort | tr '\n' ' ') == "f t " ]]
[[ $(psql -XAt -v ON_ERROR_STOP=1 -c "$reserve") == f ]]
echo 'PASS: concurrent reservation, one dispatch review, one settlement, uncertain retry blocked'
