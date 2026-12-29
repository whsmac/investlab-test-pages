-- Account archive. No scheduled expiry, eviction, update or client delete.
create table public.investlab_phase25_uploads (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 access_mode text not null check (access_mode in ('personal','selected','members')),
 payload jsonb not null,
 fingerprint bytea not null,
 unique(owner_id,fingerprint),
 check (fingerprint=sha256(convert_to(payload::text,'UTF8'))),
 check (jsonb_typeof(payload)='object' and payload ?& array['title','source','date','kind','body']
   and jsonb_typeof(payload->'title')='string' and jsonb_typeof(payload->'source')='string'
   and jsonb_typeof(payload->'date')='string' and jsonb_typeof(payload->'body')='string'
   and jsonb_typeof(payload->'kind')='string' and payload->>'kind' in ('study','news','target')
   and (access_mode<>'members' or payload->>'kind' in ('news','target'))
   and octet_length(payload::text)<=3000000)
);
create index phase25_uploads_owner on public.investlab_phase25_uploads(owner_id,created_at desc,id desc);
alter table public.investlab_phase25_uploads enable row level security;
revoke all on public.investlab_phase25_uploads from public,anon,authenticated;
grant select,insert(payload,fingerprint,access_mode) on public.investlab_phase25_uploads to authenticated;
create policy archive_owner on public.investlab_phase25_uploads for all to authenticated
 using (owner_id=(select auth.uid()) and (select auth.jwt()->>'is_anonymous')='false')
 with check (owner_id=(select auth.uid()) and (select auth.jwt()->>'is_anonymous')='false');

-- A personal upload cannot subsequently be published through either share path.
create policy protect_personal_uploads on public.investlab_phase25_shares as restrictive
 for insert to authenticated with check (not exists (
 select 1 from public.investlab_phase25_uploads u where u.owner_id=(select auth.uid())
 and u.access_mode='personal' and u.fingerprint=sha256(convert_to(investlab_phase25_shares.payload::text,'UTF8'))
));

-- Save and publish only newly inserted member items in one transaction.
create function public.investlab_phase25_archive(expected_owner uuid,items jsonb,mode text)
 returns integer language plpgsql security invoker set search_path='' as $$
declare saved integer;
begin
 if auth.uid() is null or auth.uid() is distinct from expected_owner or
    jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)=0 then
  raise exception 'Invalid upload request';
 end if;
 with added as (
  insert into public.investlab_phase25_uploads(payload,fingerprint,access_mode)
   select value,sha256(convert_to(value::text,'UTF8')),mode from jsonb_array_elements(items)
   on conflict(owner_id,fingerprint) do nothing returning payload
 ), published as (
  insert into public.investlab_phase25_shares(audience,payload)
   select 'members',payload from added where mode='members'
 )
 select count(*) into saved from added;
 return saved;
end $$;
revoke all on function public.investlab_phase25_archive(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.investlab_phase25_archive(uuid,jsonb,text) to authenticated;
