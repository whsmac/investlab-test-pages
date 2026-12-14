-- REVIEW ONLY. Apply in disposable fixture after daily-alert-receipt-rls.sql.
-- No live migration, producer, scheduler, email, or personal ledger access.
-- Trusted owner seeds review records only. No browser write grant to notices/reports.
create table public.investlab_notice_versions_review (
 id uuid not null, version integer not null check(version>0),
 prior_version integer generated always as (case when version>1 then version-1 end) stored,
 priority text not null check(priority in ('important','warning','general')),
 status text not null check(status in ('active','resolved')),
 published_at timestamptz not null default statement_timestamp(),
 title text not null check(length(btrim(title)) between 1 and 160),
 body text not null check(length(btrim(body)) between 1 and 2000),
 module text not null check(module ~ '^(0[89]|1[0-4])$'),
 research_only boolean not null default true check(research_only),
 primary key(id,version),
 foreign key(id,prior_version) references public.investlab_notice_versions_review(id,version)
);
create table public.investlab_notice_reads_review (
 user_id uuid not null default auth.uid(),
 notice_id uuid not null, notice_version integer not null,
 read_at timestamptz not null default statement_timestamp(),
 primary key(user_id,notice_id,notice_version),
 foreign key(notice_id,notice_version) references public.investlab_notice_versions_review(id,version)
);
create table public.investlab_report_versions_review (
 id uuid not null, version integer not null check(version>0),
 prior_version integer generated always as (case when version>1 then version-1 end) stored,
 kind text not null check(kind in ('daily','weekly','monthly','custom')),
 period_start date not null, period_end date not null,
 reviewed_at timestamptz not null default statement_timestamp(),
 title text not null check(length(btrim(title)) between 1 and 160),
 body text not null check(length(btrim(body)) between 1 and 30000),
 latest_market_review text not null default 'insufficient' check(latest_market_review='insufficient'),
 research_only boolean not null default true check(research_only),
 primary key(id,version), unique(id,version,kind,period_start,period_end),
 check(period_start>=date '1990-01-01' and period_end>=period_start and period_end-period_start<=366),
 check(period_end<=(reviewed_at at time zone 'Asia/Seoul')::date),
 check(kind<>'daily' or period_start=period_end),
 check(kind<>'weekly' or period_end-period_start=6),
 check(kind<>'monthly' or period_start=date_trunc('month',period_end::timestamp)::date),
 foreign key(id,prior_version,kind,period_start,period_end)
 references public.investlab_report_versions_review(id,version,kind,period_start,period_end)
);
create table public.investlab_weekly_preferences_review (
 user_id uuid primary key default auth.uid(),
 opted_in boolean not null default false
);
alter table public.investlab_notice_versions_review enable row level security;
alter table public.investlab_notice_versions_review force row level security;
alter table public.investlab_notice_reads_review enable row level security;
alter table public.investlab_notice_reads_review force row level security;
alter table public.investlab_report_versions_review enable row level security;
alter table public.investlab_report_versions_review force row level security;
alter table public.investlab_weekly_preferences_review enable row level security;
alter table public.investlab_weekly_preferences_review force row level security;
revoke all on public.investlab_notice_versions_review,public.investlab_notice_reads_review,public.investlab_report_versions_review,public.investlab_weekly_preferences_review from public,anon,authenticated,service_role;
grant select on public.investlab_notice_versions_review,public.investlab_notice_reads_review,public.investlab_report_versions_review,public.investlab_weekly_preferences_review to authenticated;
grant insert(notice_id,notice_version) on public.investlab_notice_reads_review to authenticated;
grant insert(opted_in),update(opted_in) on public.investlab_weekly_preferences_review to authenticated;
create policy notice_member_read on public.investlab_notice_versions_review for select to authenticated using(
 (select auth.uid()) is not null and (select investlab_members_private.active_member_session()) and published_at<=statement_timestamp());
create policy report_member_read on public.investlab_report_versions_review for select to authenticated using(
 (select auth.uid()) is not null and (select investlab_members_private.active_member_session()) and reviewed_at<=statement_timestamp());
create policy notice_read_own on public.investlab_notice_reads_review for select to authenticated using(
 user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()));
create policy notice_read_insert_own on public.investlab_notice_reads_review for insert to authenticated with check(
 user_id=(select auth.uid()) and (select investlab_members_private.active_member_session())
 and exists(select 1 from public.investlab_notice_versions_review n where n.id=notice_id and n.version=notice_version));
create policy preference_read_own on public.investlab_weekly_preferences_review for select to authenticated using(
 user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()));
create policy preference_insert_own on public.investlab_weekly_preferences_review for insert to authenticated with check(
 user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()));
create policy preference_update_own on public.investlab_weekly_preferences_review for update to authenticated using(
 user_id=(select auth.uid()) and (select investlab_members_private.active_member_session())) with check(
 user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()));
create function public.investlab_notice_gate_review(p_expected uuid) returns boolean
 language sql stable security invoker set search_path='' as $$
 select coalesce(p_expected=(select auth.uid()) and (select investlab_members_private.active_member_session()),false)
$$;
create function public.investlab_notice_eligible_review() returns boolean
 language sql stable security invoker set search_path='' as $$
 select exists(
  select 1 from public.investlab_notice_versions_review n
  where n.priority='important' and n.status='active'
   and not exists(select 1 from public.investlab_notice_versions_review newer where newer.id=n.id and newer.version>n.version)
   and not exists(select 1 from public.investlab_notice_reads_review r where r.notice_id=n.id and r.notice_version=n.version and r.user_id=(select auth.uid()))
 )
$$;
-- Strengthen original daily receipt candidate. Direct INSERT also requires an eligible notice.
drop policy daily_receipt_claim_own on public.investlab_daily_alert_receipts;
create policy daily_receipt_claim_own on public.investlab_daily_alert_receipts for insert to authenticated with check(
 user_id=(select auth.uid()) and (select investlab_members_private.active_member_session())
 and day_kst=(statement_timestamp() at time zone 'Asia/Seoul')::date and not acknowledged
 and (select public.investlab_notice_eligible_review()));
create function public.investlab_claim_daily_alert_review(p_expected uuid,p_day date) returns jsonb
 language plpgsql volatile security invoker set search_path='' as $$
 declare claimed boolean:=false; today date:=(statement_timestamp() at time zone 'Asia/Seoul')::date;
 begin
  if not public.investlab_notice_gate_review(p_expected) then raise exception 'member denied' using errcode='42501'; end if;
  if p_day is distinct from today then raise exception 'server day changed' using errcode='22023'; end if;
  if public.investlab_notice_eligible_review() then
   insert into public.investlab_daily_alert_receipts(claim_marker) values(true) on conflict(user_id,day_kst) do nothing returning true into claimed;
  end if;
  return jsonb_build_object('userId',p_expected,'day',today,'claimed',coalesce(claimed,false));
 end $$;
create function public.investlab_notice_read_review(p_expected uuid,p_id uuid,p_version integer) returns boolean
 language plpgsql volatile security invoker set search_path='' as $$
 begin
  if not public.investlab_notice_gate_review(p_expected) then raise exception 'member denied' using errcode='42501'; end if;
  insert into public.investlab_notice_reads_review(notice_id,notice_version) values(p_id,p_version)
  on conflict(user_id,notice_id,notice_version) do nothing;
  return true;
 end $$;
create function public.investlab_notice_ack_review(p_expected uuid,p_day date) returns boolean
 language plpgsql volatile security invoker set search_path='' as $$
 begin
  if not public.investlab_notice_gate_review(p_expected) then raise exception 'member denied' using errcode='42501'; end if;
  if p_day is distinct from (statement_timestamp() at time zone 'Asia/Seoul')::date then raise exception 'server day changed' using errcode='22023'; end if;
  update public.investlab_daily_alert_receipts set acknowledged=true where user_id=p_expected and day_kst=p_day;
  return found;
 end $$;
create function public.investlab_notice_snapshot_review(p_expected uuid) returns jsonb
 language plpgsql stable security invoker set search_path='' as $$
 declare today date:=(statement_timestamp() at time zone 'Asia/Seoul')::date; latest jsonb; reads jsonb; receipt jsonb;
 begin
  if not public.investlab_notice_gate_review(p_expected) then raise exception 'member denied' using errcode='42501'; end if;
  if (select count(distinct id) from public.investlab_notice_versions_review)>500 then raise exception 'review snapshot too large' using errcode='22023'; end if;
  with n as (select distinct on(id) * from public.investlab_notice_versions_review order by id,version desc)
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'version',version,'priority',priority,'status',status,'publishedAt',published_at,'title',title,'body',body,'module',module) order by published_at desc,id),'[]'::jsonb) into latest from n;
  with n as (select distinct on(id) id,version from public.investlab_notice_versions_review order by id,version desc)
  select coalesce(jsonb_agg(jsonb_build_object('userId',r.user_id,'id',r.notice_id,'version',r.notice_version)),'[]'::jsonb) into reads
  from public.investlab_notice_reads_review r join n on n.id=r.notice_id and n.version=r.notice_version where r.user_id=p_expected;
  select jsonb_build_object('userId',user_id,'day',day_kst,'state',case when acknowledged then 'acknowledged' else 'shown' end) into receipt
  from public.investlab_daily_alert_receipts where user_id=p_expected and day_kst=today;
  return jsonb_build_object('userId',p_expected,'now',statement_timestamp(),'notices',latest,'readVersions',reads,'receipt',receipt,'researchOnly',true);
 end $$;
revoke all on function public.investlab_notice_gate_review(uuid),public.investlab_notice_eligible_review(),public.investlab_claim_daily_alert_review(uuid,date),public.investlab_notice_read_review(uuid,uuid,integer),public.investlab_notice_ack_review(uuid,date),public.investlab_notice_snapshot_review(uuid) from public,anon,authenticated,service_role;
grant execute on function public.investlab_notice_gate_review(uuid),public.investlab_notice_eligible_review(),public.investlab_claim_daily_alert_review(uuid,date),public.investlab_notice_read_review(uuid,uuid,integer),public.investlab_notice_ack_review(uuid,date),public.investlab_notice_snapshot_review(uuid) to authenticated;
-- Legacy unscoped claim is no longer exposed in this extension.
revoke execute on function public.investlab_claim_daily_alert_v1() from authenticated;
-- No actual mail, reservation queue or producer role is granted. Trusted publication and
-- verified source/lineage plus monotonic publish-time review are prerequisites for activation.

-- Bounded literal search and owner preference RPC. Still review-only.
create function public.investlab_report_search_review(p_expected uuid,p_kind text default null,p_from date default null,p_to date default null,p_query text default '',p_limit integer default 20)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
 declare rows jsonb;
 begin
  if not public.investlab_notice_gate_review(p_expected) then raise exception 'member denied' using errcode='42501'; end if;
  if (p_kind is not null and p_kind not in ('daily','weekly','monthly','custom')) or (p_from is not null and p_to is not null and p_from>p_to) or p_query is null or length(p_query)>200 or p_limit is null or p_limit not between 1 and 50 then raise exception 'invalid query' using errcode='22023'; end if;
  select coalesce(jsonb_agg(to_jsonb(r)-'prior_version' order by r.reviewed_at desc,r.id,r.version desc),'[]'::jsonb) into rows
  from (select * from public.investlab_report_versions_review
   where (p_kind is null or kind=p_kind) and (p_from is null or period_end>=p_from) and (p_to is null or period_start<=p_to)
   and (p_query='' or strpos(lower(title||' '||body),lower(p_query))>0)
   order by reviewed_at desc,id,version desc limit p_limit) r;
  return jsonb_build_object('userId',p_expected,'now',statement_timestamp(),'reports',rows,'researchOnly',true);
 end $$;
create function public.investlab_weekly_preference_review(p_expected uuid,p_opted_in boolean default null)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
 declare choice boolean;
 begin
  if not public.investlab_notice_gate_review(p_expected) then raise exception 'member denied' using errcode='42501'; end if;
  if p_opted_in is not null then
   insert into public.investlab_weekly_preferences_review(opted_in) values(p_opted_in)
   on conflict(user_id) do update set opted_in=excluded.opted_in;
  end if;
  select opted_in into choice from public.investlab_weekly_preferences_review where user_id=p_expected;
  return jsonb_build_object('userId',p_expected,'optedIn',coalesce(choice,false),'deliveryEnabled',false);
 end $$;
revoke all on function public.investlab_report_search_review(uuid,text,date,date,text,integer),public.investlab_weekly_preference_review(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.investlab_report_search_review(uuid,text,date,date,text,integer),public.investlab_weekly_preference_review(uuid,boolean) to authenticated;
