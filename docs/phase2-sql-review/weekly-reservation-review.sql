-- REVIEW ONLY: disposable PostgreSQL fixture after common-alert-report-review.sql.
-- No delivery provider, scheduler, recipient addresses, browser grant, service_role grant,
-- or actual production worker. The fixture owner is the only actor.
create schema investlab_weekly_review_private;
revoke all on schema investlab_weekly_review_private from public,anon,authenticated,service_role;
create table investlab_weekly_review_private.attempts (
 user_id uuid not null,
 week_kst date not null check(extract(isodow from week_kst)=1),
 attempt integer not null check(attempt in (1,2)),
 attempt_id uuid not null default gen_random_uuid() unique,
 report_id uuid not null, report_version integer not null,
 scheduled_at timestamptz not null,
 reserved_at timestamptz not null default statement_timestamp(),
 outcome text not null default 'reserved' check(outcome in ('reserved','simulated-sent','uncertain','confirmed-not-sent')),
 settled_at timestamptz,
 review_only boolean not null default true check(review_only),
 primary key(user_id,week_kst,attempt),
 foreign key(report_id,report_version) references public.investlab_report_versions_review(id,version),
 check(scheduled_at<=reserved_at),
 check(date_trunc('week',scheduled_at at time zone 'Asia/Seoul')::date=week_kst),
 check(date_trunc('week',reserved_at at time zone 'Asia/Seoul')::date=week_kst),
 check((outcome='reserved' and settled_at is null) or (outcome<>'reserved' and settled_at>=reserved_at))
);
alter table investlab_weekly_review_private.attempts enable row level security;
-- Owner-only review functions use invoker rights. No policy/grant for API callers.
revoke all on investlab_weekly_review_private.attempts from public,anon,authenticated,service_role;
create function investlab_weekly_review_private.reserve_review(
 p_user uuid,p_report uuid,p_version integer,p_scheduled_at timestamptz
) returns jsonb language plpgsql volatile security invoker set search_path='' as $$
 declare now_at timestamptz:=statement_timestamp();
 week_at date:=date_trunc('week',now_at at time zone 'Asia/Seoul')::date;
 today date:=(now_at at time zone 'Asia/Seoul')::date;
 choice boolean; prev investlab_weekly_review_private.attempts%rowtype;
 r public.investlab_report_versions_review%rowtype;
 saved investlab_weekly_review_private.attempts%rowtype;
 base jsonb:=jsonb_build_object('week',week_at,'deliveryEnabled',false,'reviewOnly',true);
 next_attempt integer;
 begin
  if p_user is null or p_report is null or p_version is null or p_version<1 or p_scheduled_at is null then
   raise exception 'invalid reservation request' using errcode='22023';
  end if;
  if p_scheduled_at>now_at or date_trunc('week',p_scheduled_at at time zone 'Asia/Seoul')::date<>week_at then
   return base||jsonb_build_object('reserved',false,'reason','not-due');
  end if;
  -- Serializes reservations and opt-out updates for this user. No target membership
  -- attestation exists yet; never connect this review to a delivery provider.
  select opted_in into choice from public.investlab_weekly_preferences_review where user_id=p_user for update;
  if choice is distinct from true then return base||jsonb_build_object('reserved',false,'reason','not-opted-in'); end if;
  select * into prev from investlab_weekly_review_private.attempts where user_id=p_user and week_kst=week_at order by attempt desc limit 1;
  if found then
   if prev.outcome<>'confirmed-not-sent' or prev.attempt>=2 then
    return base||jsonb_build_object('reserved',false,'reason','already-reserved-or-uncertain');
   end if;
   if prev.report_id<>p_report or prev.report_version<>p_version or prev.scheduled_at<>p_scheduled_at then
    return base||jsonb_build_object('reserved',false,'reason','report-or-schedule-conflict');
   end if;
   next_attempt:=2;
  else next_attempt:=1;
  end if;
  select * into r from public.investlab_report_versions_review where id=p_report and version=p_version;
  if not found or r.kind<>'weekly' or r.latest_market_review<>'insufficient' or not r.research_only or r.reviewed_at>now_at or r.reviewed_at<p_scheduled_at
    or r.period_end>today or r.period_end<(p_scheduled_at at time zone 'Asia/Seoul')::date-1
    or exists(select 1 from public.investlab_report_versions_review newer where newer.id=p_report and newer.version>p_version and newer.reviewed_at<=now_at) then
   return base||jsonb_build_object('reserved',false,'reason','latest-report-review-required');
  end if;
  insert into investlab_weekly_review_private.attempts(user_id,week_kst,attempt,report_id,report_version,scheduled_at)
  values(p_user,week_at,next_attempt,p_report,p_version,p_scheduled_at)
  on conflict(user_id,week_kst,attempt) do nothing returning * into saved;
  if not found then return base||jsonb_build_object('reserved',false,'reason','already-reserved-or-uncertain'); end if;
  return base||jsonb_build_object('reserved',true,'reason','review-reservation-only','attempt',saved.attempt,'attemptId',saved.attempt_id,'reportId',saved.report_id,'reportVersion',saved.report_version);
 end $$;
create function investlab_weekly_review_private.settle_review(p_attempt uuid,p_outcome text)
 returns boolean language plpgsql volatile security invoker set search_path='' as $$
 begin
  if p_attempt is null or p_outcome is null or p_outcome not in ('simulated-sent','uncertain','confirmed-not-sent') then
   raise exception 'invalid simulated outcome' using errcode='22023';
  end if;
  update investlab_weekly_review_private.attempts set outcome=p_outcome,settled_at=statement_timestamp()
  where attempt_id=p_attempt and outcome='reserved';
  return found;
 end $$;
revoke all on function investlab_weekly_review_private.reserve_review(uuid,uuid,integer,timestamptz),
 investlab_weekly_review_private.settle_review(uuid,text) from public,anon,authenticated,service_role;
-- Keep report/attempt history. No actual sending or automatic requeue. Production must
-- separately prove active target membership, fresh consent at dispatch, provider
-- idempotency, delivery reconciliation, cost and an approved schedule.
