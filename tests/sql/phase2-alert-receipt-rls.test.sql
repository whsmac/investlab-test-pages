\set ON_ERROR_STOP on
-- Disposable PostgreSQL fixture only. Membership stub, never deployed.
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

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select set_config('fixture.active_member','true',false);
do $$ begin
 if not public.investlab_claim_daily_alert_v1() then raise exception 'first claim denied'; end if;
 if public.investlab_claim_daily_alert_v1() then raise exception 'second claim allowed'; end if;
 if (select count(*) from public.investlab_daily_alert_receipts)<>1 then raise exception 'claim count'; end if;
 if not exists(select 1 from public.investlab_daily_alert_receipts where day_kst=(statement_timestamp() at time zone 'Asia/Seoul')::date) then raise exception 'not server KST'; end if;
 update public.investlab_daily_alert_receipts set acknowledged=true;
 if public.investlab_claim_daily_alert_v1() then raise exception 'claim after acknowledge'; end if;
 begin
  update public.investlab_daily_alert_receipts set acknowledged=false;
  raise exception 'ack reset allowed';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.investlab_daily_alert_receipts(user_id,day_kst) values ('00000000-0000-0000-0000-000000000002','2020-01-01');
  raise exception 'identity/date forgery allowed';
 exception when insufficient_privilege then null; end;
 begin
  delete from public.investlab_daily_alert_receipts;
  raise exception 'delete allowed';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ begin
 if exists(select 1 from public.investlab_daily_alert_receipts) then raise exception 'B sees A receipt'; end if;
 if not public.investlab_claim_daily_alert_v1() then raise exception 'B claim denied'; end if;
 if (select count(*) from public.investlab_daily_alert_receipts)<>1 then raise exception 'B isolation'; end if;
 if public.investlab_claim_daily_alert_v1() then raise exception 'B duplicate claim'; end if;
end $$;
select set_config('fixture.active_member','false',false);
do $$ begin
 if exists(select 1 from public.investlab_daily_alert_receipts) then raise exception 'inactive reads'; end if;
 begin
  perform public.investlab_claim_daily_alert_v1();
  raise exception 'inactive claim allowed';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('fixture.active_member','true',false);
select set_config('request.jwt.claim.sub','',false);
do $$ begin
 if exists(select 1 from public.investlab_daily_alert_receipts) then raise exception 'missing uid reads'; end if;
 begin
  perform public.investlab_claim_daily_alert_v1();
  raise exception 'missing uid claim allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin
  perform public.investlab_claim_daily_alert_v1();
  raise exception 'anon claim allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
\echo 'PASS: isolated daily claim, account separation and acknowledgement'
