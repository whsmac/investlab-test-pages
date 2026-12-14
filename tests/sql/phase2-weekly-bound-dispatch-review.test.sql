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
-- Metadata-only fixture; full JS artifact validation is separately tested in Node.
insert into public.investlab_report_versions_review(id,version,kind,period_start,period_end,title,body)
 select '20000000-0000-0000-0000-000000000001',1,'weekly',d-6,d,'fixture','review only' from (select (statement_timestamp() at time zone 'Asia/Seoul')::date d) x;
insert into investlab_weekly_review_private.fixture_member_gate(user_id,active)
 select ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,i<>4 from generate_series(1,5) i;
insert into public.investlab_weekly_preferences_review(user_id,opted_in)
 select user_id,true from investlab_weekly_review_private.fixture_member_gate;
do $$
 declare u1 uuid:='00000000-0000-0000-0000-000000000001';u2 uuid:='00000000-0000-0000-0000-000000000002';
 u3 uuid:='00000000-0000-0000-0000-000000000003';u4 uuid:='00000000-0000-0000-0000-000000000004';
 u5 uuid:='00000000-0000-0000-0000-000000000005';
 rid uuid:='20000000-0000-0000-0000-000000000001';due timestamptz:=date_trunc('week',statement_timestamp() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
 r public.investlab_report_versions_review%rowtype;p jsonb;raw text;h text;v jsonb;aid uuid;
 begin
 select * into r from public.investlab_report_versions_review where id=rid and version=1;
 p:=jsonb_build_object('format','INVESTLAB_WEEKLY_DELIVERY_LOCAL_V1','report',jsonb_build_object('id',rid,'version',1,'kind','weekly','start',r.period_start,'end',r.period_end,'asOf',r.reviewed_at,'latestMarketReview','insufficient','synthetic',true,'actualDelivery',false),'scheduledAt',due,'reviewedAt',statement_timestamp(),'marketReview',jsonb_build_array(jsonb_build_object('ticker','NDX','status','insufficient','note','fixture'),jsonb_build_object('ticker','SPX','status','insufficient','note','fixture')),'scheduledEvents',null,'contentHash',repeat('a',64),'reviewOnly',true,'actualDelivery',false);
 raw:=p::text;
 v:=investlab_weekly_review_private.register_prepared_review(raw);h:=v->>'byteHash';
 if h is distinct from encode(sha256(convert_to(raw,'UTF8')),'hex') or (v->>'deliveryEnabled')::boolean then raise exception 'digest'; end if;
 if investlab_weekly_review_private.register_prepared_review(raw)->>'byteHash'<>h then raise exception 'idempotency'; end if;
 begin perform investlab_weekly_review_private.register_prepared_review(raw||' ');raise exception 'conflict accepted'; exception when invalid_parameter_value then null; end;
 begin perform investlab_weekly_review_private.register_prepared_review((p||'{"actualDelivery":true}')::text);raise exception 'actual delivery accepted'; exception when invalid_parameter_value then null; end;
 if investlab_weekly_review_private.reserve_bound_review(u4,rid,1,due,h)->>'reason'<>'fixture-member-denied' then raise exception 'inactive member'; end if;
 if investlab_weekly_review_private.reserve_bound_review(u1,rid,1,due,repeat('0',64))->>'reason'<>'prepared-original-required' then raise exception 'wrong original'; end if;
 v:=investlab_weekly_review_private.reserve_bound_review(u1,rid,1,due,h);aid:=(v->>'attemptId')::uuid;
 if not (v->>'reserved')::boolean then raise exception 'reservation'; end if;
 if (investlab_weekly_review_private.reserve_bound_review(u1,rid,1,due,h)->>'reserved')::boolean then raise exception 'duplicate'; end if;
 if investlab_weekly_review_private.settle_bound_review(aid,'simulated-sent') then raise exception 'settled before gate'; end if;
 update public.investlab_weekly_preferences_review set opted_in=false where user_id=u1;
 if investlab_weekly_review_private.check_dispatch_review(aid,h)->>'reason'<>'not-opted-in' then raise exception 'late optout'; end if;
 if (select outcome from investlab_weekly_review_private.attempts where attempt_id=aid)<>'confirmed-not-sent' then raise exception 'blocked outcome'; end if;
 update public.investlab_weekly_preferences_review set opted_in=true where user_id=u1;
 v:=investlab_weekly_review_private.reserve_bound_review(u1,rid,1,due,h);aid:=(v->>'attemptId')::uuid;
 if (v->>'attempt')::int<>2 then raise exception 'retry'; end if;
 if investlab_weekly_review_private.check_dispatch_review(aid,repeat('0',64))->>'reason'<>'original-conflict' then raise exception 'wrong dispatch digest'; end if;
 v:=investlab_weekly_review_private.check_dispatch_review(aid,h);
 if not (v->>'dispatchReviewed')::boolean or (v->>'deliveryEnabled')::boolean then raise exception 'dispatch simulation'; end if;
 if (investlab_weekly_review_private.check_dispatch_review(aid,h)->>'dispatchReviewed')::boolean then raise exception 'duplicate dispatch'; end if;
 if not investlab_weekly_review_private.settle_bound_review(aid,'uncertain') or investlab_weekly_review_private.settle_bound_review(aid,'simulated-sent') then raise exception 'immutable outcome'; end if;
 if (investlab_weekly_review_private.reserve_bound_review(u1,rid,1,due,h)->>'reserved')::boolean then raise exception 'uncertain retry'; end if;
 v:=investlab_weekly_review_private.reserve_bound_review(u2,rid,1,due,h);aid:=(v->>'attemptId')::uuid;
 update investlab_weekly_review_private.fixture_member_gate set active=false where user_id=u2;
 if investlab_weekly_review_private.check_dispatch_review(aid,h)->>'reason'<>'fixture-member-denied' then raise exception 'late membership loss'; end if;
 v:=investlab_weekly_review_private.reserve_bound_review(u3,rid,1,due,h);aid:=(v->>'attemptId')::uuid;
 update investlab_weekly_review_private.prepared_originals set payload=payload||' ' where report_id=rid;
 if investlab_weekly_review_private.check_dispatch_review(aid,h)->>'reason'<>'stale-or-changed-original' then raise exception 'mutated bytes'; end if;
 update investlab_weekly_review_private.prepared_originals set payload=raw where report_id=rid;
 v:=investlab_weekly_review_private.reserve_bound_review(u5,rid,1,due,h);aid:=(v->>'attemptId')::uuid;
 insert into public.investlab_report_versions_review(id,version,kind,period_start,period_end,title,body) values(rid,2,'weekly',r.period_start,r.period_end,'newer','fixture');
 if investlab_weekly_review_private.check_dispatch_review(aid,h)->>'reason'<>'newer-report' then raise exception 'new report not blocked'; end if;
 end $$;
set role authenticated;
do $$ begin
 begin perform 1 from investlab_weekly_review_private.prepared_originals;raise exception 'member reads original';exception when insufficient_privilege then null;end;
 begin perform investlab_weekly_review_private.check_dispatch_review(null,null);raise exception 'member dispatch access';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from investlab_weekly_review_private.bound_attempts;raise exception 'anon reads attempt';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role service_role;
do $$ begin
 begin perform investlab_weekly_review_private.register_prepared_review('{}');raise exception 'service role registers';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
\echo 'PASS: prepared bytes, fixture membership, late opt-out, revision, restricted dispatch and retry'
