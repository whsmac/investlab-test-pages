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
-- Dynamic KST date keeps this fixture valid in every week and at year boundaries.
insert into public.investlab_report_versions_review(id,version,kind,period_start,period_end,title,body)
 select '20000000-0000-0000-0000-000000000001',1,'weekly',d-6,d,'fixture','latest review insufficient' from (select (statement_timestamp() at time zone 'Asia/Seoul')::date d) x;
insert into public.investlab_report_versions_review(id,version,kind,period_start,period_end,title,body)
 select '20000000-0000-0000-0000-000000000002',1,'daily',d,d,'fixture','not weekly' from (select (statement_timestamp() at time zone 'Asia/Seoul')::date d) x;
insert into public.investlab_report_versions_review(id,version,kind,period_start,period_end,reviewed_at,title,body)
 select '20000000-0000-0000-0000-000000000003',1,'weekly',d-13,d-7,statement_timestamp()-interval '7 days','fixture','stale review' from (select (statement_timestamp() at time zone 'Asia/Seoul')::date d) x;
insert into public.investlab_weekly_preferences_review(user_id,opted_in) values
 ('00000000-0000-0000-0000-000000000001',true),
 ('00000000-0000-0000-0000-000000000002',true),
 ('00000000-0000-0000-0000-000000000003',false),
 ('00000000-0000-0000-0000-000000000004',true);
do $$
 declare a uuid:='00000000-0000-0000-0000-000000000001'; b uuid:='00000000-0000-0000-0000-000000000002';
 c uuid:='00000000-0000-0000-0000-000000000003'; d uuid:='00000000-0000-0000-0000-000000000004';
 report uuid:='20000000-0000-0000-0000-000000000001';
 due timestamptz:=date_trunc('week',statement_timestamp() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
 r jsonb; token uuid;
 begin
  r:=investlab_weekly_review_private.reserve_review(c,report,1,due);
  if r->>'reason'<>'not-opted-in' then raise exception 'consent gate'; end if;
  r:=investlab_weekly_review_private.reserve_review(a,report,1,statement_timestamp()+interval '1 day');
  if r->>'reason'<>'not-due' then raise exception 'future due'; end if;
  r:=investlab_weekly_review_private.reserve_review(a,report,1,due-interval '7 days');
  if r->>'reason'<>'not-due' then raise exception 'prior week'; end if;
  r:=investlab_weekly_review_private.reserve_review(a,'20000000-0000-0000-0000-000000000002',1,due);
  if r->>'reason'<>'latest-report-review-required' then raise exception 'daily report'; end if;
  r:=investlab_weekly_review_private.reserve_review(a,'20000000-0000-0000-0000-000000000003',1,due);
  if r->>'reason'<>'latest-report-review-required' then raise exception 'stale report'; end if;
  r:=investlab_weekly_review_private.reserve_review(a,report,1,due);
  if not (r->>'reserved')::boolean or (r->>'deliveryEnabled')::boolean or (r->>'attempt')::int<>1 then raise exception 'first reservation'; end if;
  token:=(r->>'attemptId')::uuid;
  if (investlab_weekly_review_private.reserve_review(a,report,1,due)->>'reserved')::boolean then raise exception 'duplicate reservation'; end if;
  if not investlab_weekly_review_private.settle_review(token,'confirmed-not-sent') then raise exception 'settle'; end if;
  if investlab_weekly_review_private.settle_review(token,'simulated-sent') then raise exception 'overwrite outcome'; end if;
  update public.investlab_weekly_preferences_review set opted_in=false where user_id=a;
  if investlab_weekly_review_private.reserve_review(a,report,1,due)->>'reason'<>'not-opted-in' then raise exception 'retry after optout'; end if;
  update public.investlab_weekly_preferences_review set opted_in=true where user_id=a;
  if investlab_weekly_review_private.reserve_review(a,report,2,due)->>'reason'<>'report-or-schedule-conflict' then raise exception 'retry report swap'; end if;
  r:=investlab_weekly_review_private.reserve_review(a,report,1,due);
  if not (r->>'reserved')::boolean or (r->>'attempt')::int<>2 then raise exception 'retry missing'; end if;
  perform investlab_weekly_review_private.settle_review((r->>'attemptId')::uuid,'confirmed-not-sent');
  if (investlab_weekly_review_private.reserve_review(a,report,1,due)->>'reserved')::boolean then raise exception 'third attempt'; end if;
  r:=investlab_weekly_review_private.reserve_review(b,report,1,due);
  if not (r->>'reserved')::boolean then raise exception 'B reservation'; end if;
  perform investlab_weekly_review_private.settle_review((r->>'attemptId')::uuid,'uncertain');
  if (investlab_weekly_review_private.reserve_review(b,report,1,due)->>'reserved')::boolean then raise exception 'uncertain retry'; end if;
  r:=investlab_weekly_review_private.reserve_review(d,report,1,due);
  if not (r->>'reserved')::boolean then raise exception 'D reservation'; end if;
  perform investlab_weekly_review_private.settle_review((r->>'attemptId')::uuid,'simulated-sent');
  if (investlab_weekly_review_private.reserve_review(d,report,1,due)->>'reserved')::boolean then raise exception 'sent retry'; end if;
  if (select count(*) from investlab_weekly_review_private.attempts)<>4 then raise exception 'attempt history'; end if;
 end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select set_config('fixture.active_member','true',false);
do $$ begin
 if (select count(*) from public.investlab_weekly_preferences_review)<>1 then raise exception 'own preference isolation'; end if;
 begin perform 1 from investlab_weekly_review_private.attempts; raise exception 'member reads queue'; exception when insufficient_privilege then null; end;
 begin perform investlab_weekly_review_private.reserve_review(auth.uid(),null,null,null); raise exception 'member reserves'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from investlab_weekly_review_private.attempts; raise exception 'anon reads queue'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role service_role;
do $$ begin
 begin perform 1 from investlab_weekly_review_private.attempts; raise exception 'service role reads queue'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
\echo 'PASS: weekly review reservation, consent, immutable attempts, bounded retries and private schema'
