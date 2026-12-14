\set ON_ERROR_STOP on
begin;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema investlab_members_private;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function investlab_members_private.active_member_session() returns boolean language sql stable as $$
 select coalesce(current_setting('fixture.active_member',true)='true',false)
$$;
grant usage on schema public,auth to anon,authenticated;
grant usage on schema investlab_members_private to authenticated;
revoke all on function investlab_members_private.active_member_session() from public;
grant execute on function investlab_members_private.active_member_session() to authenticated;
\ir ../../docs/phase2-sql-review/daily-alert-receipt-rls.sql
\ir ../../docs/phase2-sql-review/common-alert-report-review.sql
\ir ../../docs/phase2-sql-review/weekly-reservation-review.sql
\ir ../../docs/phase2-sql-review/weekly-bound-dispatch-review.sql

-- Commit only inside the disposable CI service, to exercise separate concurrent sessions.
insert into public.investlab_report_versions_review(id,version,kind,period_start,period_end,title,body)
 select '20000000-0000-0000-0000-000000000001',1,'weekly',d-6,d,'fixture','review only' from (select (statement_timestamp() at time zone 'Asia/Seoul')::date d) x;
insert into investlab_weekly_review_private.fixture_member_gate(user_id,active) values ('00000000-0000-0000-0000-000000000001',true);
insert into public.investlab_weekly_preferences_review(user_id,opted_in) values ('00000000-0000-0000-0000-000000000001',true);
select investlab_weekly_review_private.register_prepared_review(jsonb_build_object(
 'format','INVESTLAB_WEEKLY_DELIVERY_LOCAL_V1',
 'report',jsonb_build_object('id',id,'version',version,'kind',kind,'start',period_start,'end',period_end,'asOf',reviewed_at,'latestMarketReview','insufficient','synthetic',true,'actualDelivery',false),
 'scheduledAt',date_trunc('week',statement_timestamp() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul',
 'reviewedAt',statement_timestamp(),
 'marketReview',jsonb_build_array(jsonb_build_object('ticker','NDX','status','insufficient','note','fixture'),jsonb_build_object('ticker','SPX','status','insufficient','note','fixture')),
 'scheduledEvents',null,'contentHash',repeat('a',64),'reviewOnly',true,'actualDelivery',false)::text)
 from public.investlab_report_versions_review;
commit;
