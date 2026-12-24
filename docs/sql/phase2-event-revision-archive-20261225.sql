-- Hansuk approval 2026-12-25, 23-179. Existing TEST only. No changes to existing objects.
create table public.investlab_phase2_event_revision_archive (
  user_id uuid not null,
  archive_id text not null check (archive_id ~ '^[a-z0-9][a-z0-9_-]{0,79}$'),
  ordinal integer not null check (ordinal between 1 and 500),
  previous_ordinal integer generated always as (case when ordinal>1 then ordinal-1 end) stored,
  row_key text not null check (row_key ~ '^evrev_[0-9a-f]{64}_v[1-9][0-9]*$' and length(row_key)<=80),
  previous_hash text,
  row_hash text not null check (row_hash ~ '^[0-9a-f]{64}$'),
  body_text text not null check (octet_length(body_text) between 2 and 2000000),
  saved_at timestamptz not null default statement_timestamp(),
  primary key (user_id,archive_id,ordinal),
  unique (user_id,archive_id,row_key),
  unique (user_id,archive_id,ordinal,row_hash),
  constraint event_archive_predecessor foreign key (user_id,archive_id,previous_ordinal,previous_hash)
    references public.investlab_phase2_event_revision_archive (user_id,archive_id,ordinal,row_hash),
  constraint event_archive_first_or_next check (
    (ordinal=1 and previous_hash is null) or
    (ordinal>1 and previous_hash is not null and previous_hash ~ '^[0-9a-f]{64}$')),
  constraint event_archive_hash check (row_hash=encode(sha256(convert_to(body_text,'UTF8')),'hex')),
  constraint event_archive_body check ((
    jsonb_typeof(body_text::jsonb)='object'
    and body_text::jsonb ?& array['ordinal','number','previousHash','entry']
    and (body_text::jsonb - array['ordinal','number','previousHash','entry'])='{}'::jsonb
    and body_text::jsonb->'ordinal'=to_jsonb(ordinal)
    and jsonb_typeof(body_text::jsonb->'number')='string'
    and body_text::jsonb->'previousHash'=coalesce(to_jsonb(previous_hash),'null'::jsonb)
    and jsonb_typeof(body_text::jsonb->'entry')='object'
    and jsonb_typeof(body_text::jsonb#>'{entry,researchId}')='string'
    and jsonb_typeof(body_text::jsonb#>'{entry,version}')='number'
    and row_key='evrev_'||encode(sha256(convert_to((body_text::jsonb#>'{entry,researchId}')::text,'UTF8')),'hex')||'_v'||(body_text::jsonb#>>'{entry,version}')
  ) is true)
);
alter table public.investlab_phase2_event_revision_archive enable row level security;
alter table public.investlab_phase2_event_revision_archive force row level security;
revoke all on public.investlab_phase2_event_revision_archive from public, anon, authenticated, service_role;
grant select on public.investlab_phase2_event_revision_archive to authenticated;
grant insert (user_id,archive_id,ordinal,row_key,previous_hash,row_hash,body_text)
 on public.investlab_phase2_event_revision_archive to authenticated;
create policy phase2_event_archive_owner_read on public.investlab_phase2_event_revision_archive
  for select to authenticated using (
    user_id=(select auth.uid()) and exists(
      select 1 from public.investlab_phase2_pilot_owner o where o.user_id=(select auth.uid())
    ));
create policy phase2_event_archive_owner_append on public.investlab_phase2_event_revision_archive
  for insert to authenticated with check (
    user_id=(select auth.uid()) and exists(
      select 1 from public.investlab_phase2_pilot_owner o where o.user_id=(select auth.uid())
    ));
create function public.investlab_phase2_event_archive_reject_mutation()
 returns trigger language plpgsql security invoker set search_path='' as $$
 begin raise exception 'Event revision archive is append-only' using errcode='55000'; end
 $$;
revoke all on function public.investlab_phase2_event_archive_reject_mutation() from public,anon,authenticated,service_role;
create trigger phase2_event_archive_no_mutation
 before update or delete or truncate on public.investlab_phase2_event_revision_archive
 for each statement execute function public.investlab_phase2_event_archive_reject_mutation();
comment on table public.investlab_phase2_event_revision_archive is
 'Phase 2 23-179 private append-only event research revisions; no model or shared access. Existing Pilot owner/session gate.';
