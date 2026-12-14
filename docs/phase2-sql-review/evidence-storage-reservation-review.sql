-- D9-A3 PostgreSQL review candidate ONLY. No migration, Storage API, client grant or worker credential.
-- Serialized quota accounting: pending, uncertain, quarantined, verified and rejected objects all consume quota.
create schema investlab_evidence_storage_private_review;
revoke all on schema investlab_evidence_storage_private_review from public,anon,authenticated,service_role;
create table investlab_evidence_storage_private_review.quota (
 singleton boolean primary key default true check(singleton),
 limit_bytes bigint not null check(limit_bytes>0),
 allocated_bytes bigint not null default 0 check(allocated_bytes>=0 and allocated_bytes<=limit_bytes)
);
insert into investlab_evidence_storage_private_review.quota(limit_bytes) values(209715200);
create table investlab_evidence_storage_private_review.reservations (
 request_id uuid primary key,
 evidence_id uuid not null references public.investlab_shared_evidence_review(id) on delete restrict,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 byte_size integer not null check(byte_size between 1 and 10485760),
 mime text not null check(mime in ('application/pdf','image/jpeg','image/png','image/webp')),
 state text not null default 'reserved' check(state in ('reserved','uploading','uncertain','quarantined','verified','rejected','failed','cancelled')),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp()
);
create unique index storage_active_digest_review on investlab_evidence_storage_private_review.reservations(sha256) where state not in ('failed','cancelled');
create unique index storage_active_evidence_review on investlab_evidence_storage_private_review.reservations(evidence_id) where state not in ('failed','cancelled');
alter table investlab_evidence_storage_private_review.quota enable row level security;
alter table investlab_evidence_storage_private_review.reservations enable row level security;
revoke all on all tables in schema investlab_evidence_storage_private_review from public,anon,authenticated,service_role;
-- Invoker only, executable by schema/function owner for isolated fixtures; no runtime role enabled.
create function investlab_evidence_storage_private_review.reserve(p_request uuid,p_evidence uuid)
 returns text language plpgsql volatile security invoker set search_path='' as $$
 declare q investlab_evidence_storage_private_review.quota%rowtype;
         old_row investlab_evidence_storage_private_review.reservations%rowtype;
         e public.investlab_shared_evidence_review%rowtype;
 begin
  if p_request is null or p_evidence is null then raise exception 'invalid reservation' using errcode='22023'; end if;
  -- Every writer takes the same quota row lock first.
  select * into strict q from investlab_evidence_storage_private_review.quota where singleton for update;
  select * into old_row from investlab_evidence_storage_private_review.reservations where request_id=p_request;
  if found then
   if old_row.evidence_id<>p_evidence then raise exception 'request conflict' using errcode='22023'; end if;
   return old_row.state;
  end if;
  select * into e from public.investlab_shared_evidence_review where id=p_evidence and kind='file';
  if not found then raise exception 'file evidence unavailable' using errcode='22023'; end if;
  if exists(select 1 from investlab_evidence_storage_private_review.reservations where (sha256=e.sha256 or evidence_id=e.id) and state not in ('failed','cancelled')) then
   raise exception 'existing reservation requires private reconciliation' using errcode='23505';
  end if;
  if e.byte_size>q.limit_bytes-q.allocated_bytes then raise exception 'quota exceeded' using errcode='22023'; end if;
  insert into investlab_evidence_storage_private_review.reservations(request_id,evidence_id,sha256,byte_size,mime)
   values(p_request,e.id,e.sha256,e.byte_size,e.mime);
  update investlab_evidence_storage_private_review.quota set allocated_bytes=allocated_bytes+e.byte_size where singleton;
  return 'reserved';
 end $$;
revoke all on function investlab_evidence_storage_private_review.reserve(uuid,uuid) from public,anon,authenticated,service_role;
create function investlab_evidence_storage_private_review.transition(
 p_request uuid,p_expected text,p_next text,
 p_object_confirmed boolean default false,p_digest_confirmed boolean default false,
 p_scan_passed boolean default false,p_format_passed boolean default false,p_absence_confirmed boolean default false
) returns text language plpgsql volatile security invoker set search_path='' as $$
 declare r investlab_evidence_storage_private_review.reservations%rowtype;
 begin
  perform 1 from investlab_evidence_storage_private_review.quota where singleton for update;
  if not found then raise exception 'quota unavailable'; end if;
  select * into r from investlab_evidence_storage_private_review.reservations where request_id=p_request for update;
  if not found or p_expected is null or p_next is null or r.state<>p_expected then raise exception 'stale or unknown state' using errcode='22023'; end if;
  if not ((r.state='reserved' and p_next in ('uploading','cancelled'))
   or (r.state='uploading' and p_next in ('quarantined','uncertain','failed'))
   or (r.state='uncertain' and p_next in ('quarantined','failed'))
   or (r.state='quarantined' and p_next in ('verified','rejected'))) then raise exception 'invalid transition' using errcode='22023'; end if;
  if p_next in ('quarantined','verified') and not (p_object_confirmed is true and p_digest_confirmed is true) then raise exception 'object/digest unconfirmed' using errcode='22023'; end if;
  if p_next='verified' and not (p_scan_passed is true and p_format_passed is true) then raise exception 'safety checks unconfirmed' using errcode='22023'; end if;
  if p_next in ('failed','cancelled') then
   if p_absence_confirmed is not true then raise exception 'absence unconfirmed' using errcode='22023'; end if;
   update investlab_evidence_storage_private_review.quota set allocated_bytes=allocated_bytes-r.byte_size where singleton;
  end if;
  update investlab_evidence_storage_private_review.reservations set state=p_next,updated_at=clock_timestamp() where request_id=p_request;
  return p_next;
 end $$;
revoke all on function investlab_evidence_storage_private_review.transition(uuid,text,text,boolean,boolean,boolean,boolean,boolean) from public,anon,authenticated,service_role;
-- No verified-file reuse grants yet: duplicate digest is blocked, not silently linked.
-- Trusted worker identity, evidence consent, byte verification, cleanup of rejected objects,
-- actual storage inventory reconciliation, and concurrent multi-session tests remain mandatory.
