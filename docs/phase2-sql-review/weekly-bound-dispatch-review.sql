-- D9-E2 REVIEW ONLY. Apply after weekly-reservation-review.sql in disposable PostgreSQL.
-- Fixture owner only. No actual membership authority, delivery endpoint, credentials, addresses or worker grants.
-- Server byte digest is distinct from JS contentHash (canonical JSON). Trusted fixture loader must validate
-- the complete JS artifact before registering it; SQL checks metadata and exact bytes, not source authenticity.
create table investlab_weekly_review_private.fixture_member_gate (
 user_id uuid primary key,
 active boolean not null default false
);
create table investlab_weekly_review_private.prepared_originals (
 report_id uuid not null, report_version integer not null,
 scheduled_at timestamptz not null, reviewed_at timestamptz not null,
 payload text not null check(octet_length(payload) between 1 and 3000000),
 byte_hash text not null check(byte_hash ~ '^[0-9a-f]{64}
 primary key(report_id,report_version,scheduled_at),
 foreign key(report_id,report_version) references public.investlab_report_versions_review(id,version),
 check(scheduled_at<=reviewed_at),
 check(date_trunc('week',scheduled_at at time zone 'Asia/Seoul')=date_trunc('week',reviewed_at at time zone 'Asia/Seoul'))
);
create table investlab_weekly_review_private.bound_attempts (
 attempt_id uuid primary key references investlab_weekly_review_private.attempts(attempt_id),
 report_id uuid not null, report_version integer not null, scheduled_at timestamptz not null,
 byte_hash text not null check(byte_hash ~ '^[0-9a-f]{64}$'),
 phase text not null default 'reserved' check(phase in ('reserved','blocked','dispatch-reviewed','settled')),
 checked_at timestamptz, block_reason text,
 foreign key(report_id,report_version,scheduled_at) references investlab_weekly_review_private.prepared_originals(report_id,report_version,scheduled_at),
 check((phase='reserved' and checked_at is null and block_reason is null) or
       (phase='blocked' and checked_at is not null and block_reason is not null) or
       (phase in ('dispatch-reviewed','settled') and checked_at is not null and block_reason is null))
);
alter table investlab_weekly_review_private.fixture_member_gate enable row level security;
alter table investlab_weekly_review_private.prepared_originals enable row level security;
alter table investlab_weekly_review_private.bound_attempts enable row level security;
revoke all on investlab_weekly_review_private.fixture_member_gate,investlab_weekly_review_private.prepared_originals,investlab_weekly_review_private.bound_attempts from public,anon,authenticated,service_role;

create function investlab_weekly_review_private.register_prepared_review(p_payload text)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
 declare p jsonb; r public.investlab_report_versions_review%rowtype;
 a investlab_weekly_review_private.prepared_originals%rowtype;
 due timestamptz; checked timestamptz; rid uuid; ver integer;
 begin
 if p_payload is null or octet_length(p_payload) not between 1 and 3000000 then raise exception 'invalid prepared bytes' using errcode='22023'; end if;
 p:=p_payload::jsonb;
 if jsonb_typeof(p) is distinct from 'object' or not (p ?& array['format','report','scheduledAt','reviewedAt','marketReview','scheduledEvents','contentHash','reviewOnly','actualDelivery'])
 or (select count(*) from jsonb_object_keys(p))<>9
 or p->>'format' is distinct from 'INVESTLAB_WEEKLY_DELIVERY_LOCAL_V1'
 or p->'reviewOnly' is distinct from 'true'::jsonb or p->'actualDelivery' is distinct from 'false'::jsonb
 or coalesce(p->>'contentHash','') !~ '^[0-9a-f]{64}$'
 or jsonb_typeof(p->'marketReview') is distinct from 'array' then raise exception 'invalid prepared review' using errcode='22023'; end if;
 if jsonb_array_length(p->'marketReview')<>2 or
 (select count(distinct x->>'ticker') from jsonb_array_elements(p->'marketReview') x)<>2 or
 exists(select 1 from jsonb_array_elements(p->'marketReview') x where coalesce(x->>'ticker','') not in ('NDX','SPX') or x->>'status' is distinct from 'insufficient' or length(btrim(coalesce(x->>'note',''))) not between 1 and 1000) then
 raise exception 'two-index review required' using errcode='22023'; end if;
 rid:=(p#>>'{report,id}')::uuid;ver:=(p#>>'{report,version}')::int;due:=(p->>'scheduledAt')::timestamptz;checked:=(p->>'reviewedAt')::timestamptz;
 select * into r from public.investlab_report_versions_review where id=rid and version=ver for share;
 if not found or due is null or checked is null or due>checked or checked>statement_timestamp() or checked<statement_timestamp()-interval '24 hours'
 or r.kind<>'weekly' or r.reviewed_at<due or r.reviewed_at>checked or r.period_end<(checked at time zone 'Asia/Seoul')::date-1
 or p#>>'{report,kind}' is distinct from r.kind or (p#>>'{report,start}')::date is distinct from r.period_start or (p#>>'{report,end}')::date is distinct from r.period_end
 or (p#>>'{report,asOf}')::timestamptz is distinct from r.reviewed_at or p#>>'{report,latestMarketReview}' is distinct from 'insufficient'
 or p#>'{report,synthetic}' is distinct from 'true'::jsonb or p#>'{report,actualDelivery}' is distinct from 'false'::jsonb then
 raise exception 'prepared report metadata mismatch' using errcode='22023'; end if;
 insert into investlab_weekly_review_private.prepared_originals(report_id,report_version,scheduled_at,reviewed_at,payload,byte_hash)
 values(rid,ver,due,checked,p_payload,encode(sha256(convert_to(p_payload,'UTF8')),'hex')) on conflict do nothing;
 select * into a from investlab_weekly_review_private.prepared_originals where report_id=rid and report_version=ver and scheduled_at=due;
 if a.payload is distinct from p_payload then raise exception 'prepared original conflict' using errcode='22023'; end if;
 return jsonb_build_object('byteHash',a.byte_hash,'reviewOnly',true,'deliveryEnabled',false);
 end $$;

-- All paths lock fixture membership then the preference, then attempt records.
create function investlab_weekly_review_private.reserve_bound_review(p_user uuid,p_report uuid,p_version integer,p_due timestamptz,p_hash text)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
 declare active_member boolean; choice boolean; a investlab_weekly_review_private.prepared_originals%rowtype;
 prev investlab_weekly_review_private.attempts%rowtype; bound investlab_weekly_review_private.bound_attempts%rowtype; v jsonb;
 base jsonb:=jsonb_build_object('reserved',false,'deliveryEnabled',false,'reviewOnly',true);
 begin
 select active into active_member from investlab_weekly_review_private.fixture_member_gate where user_id=p_user for update;
 if active_member is distinct from true then return base||jsonb_build_object('reason','fixture-member-denied'); end if;
 select opted_in into choice from public.investlab_weekly_preferences_review where user_id=p_user for update;
 if choice is distinct from true then return base||jsonb_build_object('reason','not-opted-in'); end if;
 select * into a from investlab_weekly_review_private.prepared_originals where report_id=p_report and report_version=p_version and scheduled_at=p_due;
 if not found or a.byte_hash is distinct from p_hash or a.byte_hash is distinct from encode(sha256(convert_to(a.payload,'UTF8')),'hex') or a.reviewed_at<statement_timestamp()-interval '24 hours' then return base||jsonb_build_object('reason','prepared-original-required'); end if;
 select * into prev from investlab_weekly_review_private.attempts where user_id=p_user and week_kst=date_trunc('week',statement_timestamp() at time zone 'Asia/Seoul')::date order by attempt desc limit 1;
 if found then
  select * into bound from investlab_weekly_review_private.bound_attempts where attempt_id=prev.attempt_id;
  if not found or bound.byte_hash is distinct from p_hash or bound.report_id is distinct from p_report or bound.report_version is distinct from p_version or bound.scheduled_at is distinct from p_due then return base||jsonb_build_object('reason','original-conflict'); end if;
 end if;
 v:=investlab_weekly_review_private.reserve_review(p_user,p_report,p_version,p_due);
 if (v->>'reserved')::boolean then
  insert into investlab_weekly_review_private.bound_attempts(attempt_id,report_id,report_version,scheduled_at,byte_hash) values((v->>'attemptId')::uuid,p_report,p_version,p_due,p_hash);
 end if;
 return v||jsonb_build_object('byteHash',p_hash);
 end $$;

create function investlab_weekly_review_private.check_dispatch_review(p_attempt uuid,p_hash text)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
 declare who uuid; active_member boolean; choice boolean; x investlab_weekly_review_private.attempts%rowtype;
 b investlab_weekly_review_private.bound_attempts%rowtype; a investlab_weekly_review_private.prepared_originals%rowtype;
 reason text; now_at timestamptz:=statement_timestamp();
 base jsonb:=jsonb_build_object('dispatchReviewed',false,'deliveryEnabled',false,'reviewOnly',true);
 begin
 select user_id into who from investlab_weekly_review_private.attempts where attempt_id=p_attempt;
 if not found then return base||jsonb_build_object('reason','unknown-attempt'); end if;
 select active into active_member from investlab_weekly_review_private.fixture_member_gate where user_id=who for update;
 select opted_in into choice from public.investlab_weekly_preferences_review where user_id=who for update;
 select * into x from investlab_weekly_review_private.attempts where attempt_id=p_attempt for update;
 select * into b from investlab_weekly_review_private.bound_attempts where attempt_id=p_attempt for update;
 if not found or b.phase<>'reserved' or x.outcome<>'reserved' then return base||jsonb_build_object('reason','attempt-not-available'); end if;
 if b.byte_hash is distinct from p_hash then return base||jsonb_build_object('reason','original-conflict'); end if;
 select * into a from investlab_weekly_review_private.prepared_originals where report_id=b.report_id and report_version=b.report_version and scheduled_at=b.scheduled_at;
 if active_member is distinct from true then reason:='fixture-member-denied';
 elsif choice is distinct from true then reason:='not-opted-in';
 elsif a.byte_hash is distinct from b.byte_hash or a.byte_hash is distinct from encode(sha256(convert_to(a.payload,'UTF8')),'hex') or a.reviewed_at<now_at-interval '24 hours' or x.week_kst<>date_trunc('week',now_at at time zone 'Asia/Seoul')::date then reason:='stale-or-changed-original';
 elsif exists(select 1 from public.investlab_report_versions_review newer where newer.id=x.report_id and newer.version>x.report_version and newer.reviewed_at<=now_at) then reason:='newer-report';
 end if;
 if reason is not null then
  update investlab_weekly_review_private.bound_attempts set phase='blocked',checked_at=now_at,block_reason=reason where attempt_id=p_attempt;
  perform investlab_weekly_review_private.settle_review(p_attempt,'confirmed-not-sent');
  return base||jsonb_build_object('reason',reason);
 end if;
 update investlab_weekly_review_private.bound_attempts set phase='dispatch-reviewed',checked_at=now_at where attempt_id=p_attempt;
 return base||jsonb_build_object('dispatchReviewed',true,'reason','simulation-only','byteHash',b.byte_hash);
 end $$;

create function investlab_weekly_review_private.settle_bound_review(p_attempt uuid,p_outcome text)
 returns boolean language plpgsql volatile security invoker set search_path='' as $$
 declare b investlab_weekly_review_private.bound_attempts%rowtype;
 begin
 if p_outcome is null or p_outcome not in ('simulated-sent','uncertain','confirmed-not-sent') then raise exception 'invalid simulated outcome' using errcode='22023'; end if;
 -- Same row order as dispatch check. Never send or return an address.
 perform 1 from investlab_weekly_review_private.attempts where attempt_id=p_attempt for update;
 select * into b from investlab_weekly_review_private.bound_attempts where attempt_id=p_attempt for update;
 if not found or b.phase<>'dispatch-reviewed' then return false; end if;
 if not investlab_weekly_review_private.settle_review(p_attempt,p_outcome) then return false; end if;
 update investlab_weekly_review_private.bound_attempts set phase='settled' where attempt_id=p_attempt;
 return true;
 end $$;
revoke all on function investlab_weekly_review_private.register_prepared_review(text),
 investlab_weekly_review_private.reserve_bound_review(uuid,uuid,integer,timestamptz,text),
 investlab_weekly_review_private.check_dispatch_review(uuid,text),
 investlab_weekly_review_private.settle_bound_review(uuid,text) from public,anon,authenticated,service_role;
-- Owner-only fixture deliberately cannot authorize a real network send. Real membership authority,
-- recipient verification, payload validation at trusted ingestion, provider reconciliation and
-- external-side-effect/opt-out race policy require separate operational approval.
),
 primary key(report_id,report_version,scheduled_at),
 foreign key(report_id,report_version) references public.investlab_report_versions_review(id,version),
 check(scheduled_at<=reviewed_at),
 check(date_trunc('week',scheduled_at at time zone 'Asia/Seoul')=date_trunc('week',reviewed_at at time zone 'Asia/Seoul'))
);
create table investlab_weekly_review_private.bound_attempts (
 attempt_id uuid primary key references investlab_weekly_review_private.attempts(attempt_id),
 report_id uuid not null, report_version integer not null, scheduled_at timestamptz not null,
 byte_hash text not null check(byte_hash ~ '^[0-9a-f]{64}$'),
 phase text not null default 'reserved' check(phase in ('reserved','blocked','dispatch-reviewed','settled')),
 checked_at timestamptz, block_reason text,
 foreign key(report_id,report_version,scheduled_at) references investlab_weekly_review_private.prepared_originals(report_id,report_version,scheduled_at),
 check((phase='reserved' and checked_at is null and block_reason is null) or
       (phase='blocked' and checked_at is not null and block_reason is not null) or
       (phase in ('dispatch-reviewed','settled') and checked_at is not null and block_reason is null))
);
alter table investlab_weekly_review_private.fixture_member_gate enable row level security;
alter table investlab_weekly_review_private.prepared_originals enable row level security;
alter table investlab_weekly_review_private.bound_attempts enable row level security;
revoke all on investlab_weekly_review_private.fixture_member_gate,investlab_weekly_review_private.prepared_originals,investlab_weekly_review_private.bound_attempts from public,anon,authenticated,service_role;

create function investlab_weekly_review_private.register_prepared_review(p_payload text)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
 declare p jsonb; r public.investlab_report_versions_review%rowtype;
 a investlab_weekly_review_private.prepared_originals%rowtype;
 due timestamptz; checked timestamptz; rid uuid; ver integer;
 begin
 if p_payload is null or octet_length(p_payload) not between 1 and 3000000 then raise exception 'invalid prepared bytes' using errcode='22023'; end if;
 p:=p_payload::jsonb;
 if jsonb_typeof(p) is distinct from 'object' or not (p ?& array['format','report','scheduledAt','reviewedAt','marketReview','scheduledEvents','contentHash','reviewOnly','actualDelivery'])
 or (select count(*) from jsonb_object_keys(p))<>9
 or p->>'format' is distinct from 'INVESTLAB_WEEKLY_DELIVERY_LOCAL_V1'
 or p->'reviewOnly' is distinct from 'true'::jsonb or p->'actualDelivery' is distinct from 'false'::jsonb
 or coalesce(p->>'contentHash','') !~ '^[0-9a-f]{64}$'
 or jsonb_typeof(p->'marketReview') is distinct from 'array' then raise exception 'invalid prepared review' using errcode='22023'; end if;
 if jsonb_array_length(p->'marketReview')<>2 or
 (select count(distinct x->>'ticker') from jsonb_array_elements(p->'marketReview') x)<>2 or
 exists(select 1 from jsonb_array_elements(p->'marketReview') x where coalesce(x->>'ticker','') not in ('NDX','SPX') or x->>'status' is distinct from 'insufficient' or length(btrim(coalesce(x->>'note',''))) not between 1 and 1000) then
 raise exception 'two-index review required' using errcode='22023'; end if;
 rid:=(p#>>'{report,id}')::uuid;ver:=(p#>>'{report,version}')::int;due:=(p->>'scheduledAt')::timestamptz;checked:=(p->>'reviewedAt')::timestamptz;
 select * into r from public.investlab_report_versions_review where id=rid and version=ver for share;
 if not found or due is null or checked is null or due>checked or checked>statement_timestamp() or checked<statement_timestamp()-interval '24 hours'
 or r.kind<>'weekly' or r.reviewed_at<due or r.reviewed_at>checked or r.period_end<(checked at time zone 'Asia/Seoul')::date-1
 or p#>>'{report,kind}' is distinct from r.kind or (p#>>'{report,start}')::date is distinct from r.period_start or (p#>>'{report,end}')::date is distinct from r.period_end
 or (p#>>'{report,asOf}')::timestamptz is distinct from r.reviewed_at or p#>>'{report,latestMarketReview}' is distinct from 'insufficient'
 or p#>'{report,synthetic}' is distinct from 'true'::jsonb or p#>'{report,actualDelivery}' is distinct from 'false'::jsonb then
 raise exception 'prepared report metadata mismatch' using errcode='22023'; end if;
 insert into investlab_weekly_review_private.prepared_originals(report_id,report_version,scheduled_at,reviewed_at,payload)
 values(rid,ver,due,checked,p_payload) on conflict do nothing;
 select * into a from investlab_weekly_review_private.prepared_originals where report_id=rid and report_version=ver and scheduled_at=due;
 if a.payload is distinct from p_payload then raise exception 'prepared original conflict' using errcode='22023'; end if;
 return jsonb_build_object('byteHash',a.byte_hash,'reviewOnly',true,'deliveryEnabled',false);
 end $$;

-- All paths lock fixture membership then the preference, then attempt records.
create function investlab_weekly_review_private.reserve_bound_review(p_user uuid,p_report uuid,p_version integer,p_due timestamptz,p_hash text)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
 declare active_member boolean; choice boolean; a investlab_weekly_review_private.prepared_originals%rowtype;
 prev investlab_weekly_review_private.attempts%rowtype; bound investlab_weekly_review_private.bound_attempts%rowtype; v jsonb;
 base jsonb:=jsonb_build_object('reserved',false,'deliveryEnabled',false,'reviewOnly',true);
 begin
 select active into active_member from investlab_weekly_review_private.fixture_member_gate where user_id=p_user for update;
 if active_member is distinct from true then return base||jsonb_build_object('reason','fixture-member-denied'); end if;
 select opted_in into choice from public.investlab_weekly_preferences_review where user_id=p_user for update;
 if choice is distinct from true then return base||jsonb_build_object('reason','not-opted-in'); end if;
 select * into a from investlab_weekly_review_private.prepared_originals where report_id=p_report and report_version=p_version and scheduled_at=p_due;
 if not found or a.byte_hash is distinct from p_hash or a.reviewed_at<statement_timestamp()-interval '24 hours' then return base||jsonb_build_object('reason','prepared-original-required'); end if;
 select * into prev from investlab_weekly_review_private.attempts where user_id=p_user and week_kst=date_trunc('week',statement_timestamp() at time zone 'Asia/Seoul')::date order by attempt desc limit 1;
 if found then
  select * into bound from investlab_weekly_review_private.bound_attempts where attempt_id=prev.attempt_id;
  if not found or bound.byte_hash is distinct from p_hash or bound.report_id is distinct from p_report or bound.report_version is distinct from p_version or bound.scheduled_at is distinct from p_due then return base||jsonb_build_object('reason','original-conflict'); end if;
 end if;
 v:=investlab_weekly_review_private.reserve_review(p_user,p_report,p_version,p_due);
 if (v->>'reserved')::boolean then
  insert into investlab_weekly_review_private.bound_attempts(attempt_id,report_id,report_version,scheduled_at,byte_hash) values((v->>'attemptId')::uuid,p_report,p_version,p_due,p_hash);
 end if;
 return v||jsonb_build_object('byteHash',p_hash);
 end $$;

create function investlab_weekly_review_private.check_dispatch_review(p_attempt uuid,p_hash text)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
 declare who uuid; active_member boolean; choice boolean; x investlab_weekly_review_private.attempts%rowtype;
 b investlab_weekly_review_private.bound_attempts%rowtype; a investlab_weekly_review_private.prepared_originals%rowtype;
 reason text; now_at timestamptz:=statement_timestamp();
 base jsonb:=jsonb_build_object('dispatchReviewed',false,'deliveryEnabled',false,'reviewOnly',true);
 begin
 select user_id into who from investlab_weekly_review_private.attempts where attempt_id=p_attempt;
 if not found then return base||jsonb_build_object('reason','unknown-attempt'); end if;
 select active into active_member from investlab_weekly_review_private.fixture_member_gate where user_id=who for update;
 select opted_in into choice from public.investlab_weekly_preferences_review where user_id=who for update;
 select * into x from investlab_weekly_review_private.attempts where attempt_id=p_attempt for update;
 select * into b from investlab_weekly_review_private.bound_attempts where attempt_id=p_attempt for update;
 if not found or b.phase<>'reserved' or x.outcome<>'reserved' then return base||jsonb_build_object('reason','attempt-not-available'); end if;
 if b.byte_hash is distinct from p_hash then return base||jsonb_build_object('reason','original-conflict'); end if;
 select * into a from investlab_weekly_review_private.prepared_originals where report_id=b.report_id and report_version=b.report_version and scheduled_at=b.scheduled_at;
 if active_member is distinct from true then reason:='fixture-member-denied';
 elsif choice is distinct from true then reason:='not-opted-in';
 elsif a.byte_hash is distinct from b.byte_hash or a.reviewed_at<now_at-interval '24 hours' or x.week_kst<>date_trunc('week',now_at at time zone 'Asia/Seoul')::date then reason:='stale-or-changed-original';
 elsif exists(select 1 from public.investlab_report_versions_review newer where newer.id=x.report_id and newer.version>x.report_version and newer.reviewed_at<=now_at) then reason:='newer-report';
 end if;
 if reason is not null then
  update investlab_weekly_review_private.bound_attempts set phase='blocked',checked_at=now_at,block_reason=reason where attempt_id=p_attempt;
  perform investlab_weekly_review_private.settle_review(p_attempt,'confirmed-not-sent');
  return base||jsonb_build_object('reason',reason);
 end if;
 update investlab_weekly_review_private.bound_attempts set phase='dispatch-reviewed',checked_at=now_at where attempt_id=p_attempt;
 return base||jsonb_build_object('dispatchReviewed',true,'reason','simulation-only','byteHash',b.byte_hash);
 end $$;

create function investlab_weekly_review_private.settle_bound_review(p_attempt uuid,p_outcome text)
 returns boolean language plpgsql volatile security invoker set search_path='' as $$
 declare b investlab_weekly_review_private.bound_attempts%rowtype;
 begin
 if p_outcome is null or p_outcome not in ('simulated-sent','uncertain','confirmed-not-sent') then raise exception 'invalid simulated outcome' using errcode='22023'; end if;
 -- Same row order as dispatch check. Never send or return an address.
 perform 1 from investlab_weekly_review_private.attempts where attempt_id=p_attempt for update;
 select * into b from investlab_weekly_review_private.bound_attempts where attempt_id=p_attempt for update;
 if not found or b.phase<>'dispatch-reviewed' then return false; end if;
 if not investlab_weekly_review_private.settle_review(p_attempt,p_outcome) then return false; end if;
 update investlab_weekly_review_private.bound_attempts set phase='settled' where attempt_id=p_attempt;
 return true;
 end $$;
revoke all on function investlab_weekly_review_private.register_prepared_review(text),
 investlab_weekly_review_private.reserve_bound_review(uuid,uuid,integer,timestamptz,text),
 investlab_weekly_review_private.check_dispatch_review(uuid,text),
 investlab_weekly_review_private.settle_bound_review(uuid,text) from public,anon,authenticated,service_role;
-- Owner-only fixture deliberately cannot authorize a real network send. Real membership authority,
-- recipient verification, payload validation at trusted ingestion, provider reconciliation and
-- external-side-effect/opt-out race policy require separate operational approval.
