#!/usr/bin/env bash
# CI disposable database ONLY. No connection to deployed Supabase.
set -euo pipefail
[[ "$PGHOST" == 127.0.0.1 && "$PGDATABASE" == investlab_fixture && "$PGUSER" == postgres && "$PGPASSWORD" == fixture_only ]] || { echo "Refusing non-fixture database"; exit 1; }
tmp=$(mktemp -d)
db="investlab_concurrency_fixture"
createdb "$db"
trap 'dropdb --if-exists "$db"; rm -rf "$tmp"' EXIT
export PGDATABASE="$db"
psql -X -v ON_ERROR_STOP=1 <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema investlab_members_private;
create function auth.uid() returns uuid language sql stable as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
create function investlab_members_private.active_member_session() returns boolean language sql stable as $$ select true $$;
\i docs/phase2-sql-review/shared-research-atomic-v2-rls.sql
\i docs/phase2-sql-review/shared-evidence-metadata-review.sql
\i docs/phase2-sql-review/evidence-storage-reservation-review.sql
insert into public.investlab_shared_research_entries(id,request_id,body) values
('10000000-0000-0000-0000-000000000001',gen_random_uuid(),'fixture A'),
('10000000-0000-0000-0000-000000000002',gen_random_uuid(),'fixture B');
insert into public.investlab_shared_evidence_review(id,entry_id,observed_date,kind,file_name,mime,byte_size,sha256) values
('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','2026-12-14','file','a.pdf','application/pdf',100,repeat('a',64)),
('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','2026-12-14','file','b.pdf','application/pdf',100,repeat('b',64));
update investlab_evidence_storage_private_review.quota set limit_bytes=150;
SQL
# A reserves and holds the quota lock; B must wait for A's commit.
PGAPPNAME=fixture_reserve_a psql -X -v ON_ERROR_STOP=1 >"$tmp/a.log" 2>&1 <<'SQL' &
begin;
select investlab_evidence_storage_private_review.reserve('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001');
select pg_sleep(5);
commit;
SQL
a=$!
# Wait until A is actually holding the lock, not merely launched.
ready=0
for _ in $(seq 1 40); do
 if [[ "$(psql -XAtc "select count(*) from pg_stat_activity where application_name='fixture_reserve_a' and wait_event='PgSleep'")" == 1 ]]; then ready=1; break; fi
 sleep 0.1
done
[[ "$ready" == 1 ]] || { cat "$tmp/a.log"; exit 1; }
PGAPPNAME=fixture_reserve_b psql -X -v ON_ERROR_STOP=1 >"$tmp/b.log" 2>&1 <<'SQL' &
set lock_timeout='10s';
select investlab_evidence_storage_private_review.reserve('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002');
SQL
b=$!
blocked=0
for _ in $(seq 1 30); do
 if [[ "$(psql -XAtc "select count(*) from pg_stat_activity where application_name='fixture_reserve_b' and wait_event_type='Lock' and cardinality(pg_blocking_pids(pid))>0")" == 1 ]]; then blocked=1; break; fi
 sleep 0.1
done
wait "$a" || { cat "$tmp/a.log"; exit 1; }
if wait "$b"; then echo "B unexpectedly reserved"; exit 1; fi
[[ "$blocked" == 1 ]] || { echo "No observed concurrent lock contention"; exit 1; }
grep -q 'quota exceeded' "$tmp/b.log"
psql -X -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
 if (select allocated_bytes from investlab_evidence_storage_private_review.quota)<>100 then raise exception 'concurrent quota mismatch'; end if;
 if (select count(*) from investlab_evidence_storage_private_review.reservations)<>1 then raise exception 'concurrent reservation mismatch'; end if;
end $$;
SQL
echo 'PASS: observed concurrent lock contention; second reservation rejected; accounting preserved'
# Roles are cluster-wide, created only in this disposable CI service.
psql -X -v ON_ERROR_STOP=1 -d investlab_fixture -c "select 1" >/dev/null
