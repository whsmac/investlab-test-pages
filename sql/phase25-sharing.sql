create table public.investlab_phase25_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  audience text not null default 'direct',
  recipient_id uuid references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  check ((audience='direct' and recipient_id is not null and owner_id <> recipient_id)
      or (audience='members' and recipient_id is null and payload->>'kind' in ('news','target'))),
  check (jsonb_typeof(payload->'title')='string' and jsonb_typeof(payload->'body')='string'
         and jsonb_typeof(payload->'source')='string' and jsonb_typeof(payload->'date')='string'),
  check (jsonb_typeof(payload) = 'object' and
         payload ?& array['title','source','date','kind','body'] and
         jsonb_typeof(payload->'kind') = 'string' and
         payload->>'kind' in ('study','news','target') and
         octet_length(payload::text) <= 1000000)
);
create index phase25_inbox on public.investlab_phase25_shares (recipient_id,created_at desc);
create index phase25_outbox on public.investlab_phase25_shares (owner_id,created_at desc);
alter table public.investlab_phase25_shares enable row level security;
revoke all on public.investlab_phase25_shares from public,anon,authenticated;
grant select,delete,insert(recipient_id,payload,audience) on public.investlab_phase25_shares to authenticated;
create policy registered_only on public.investlab_phase25_shares as restrictive for all to authenticated
 using ((select auth.uid()) is not null and (select auth.jwt()->>'is_anonymous')='false')
 with check ((select auth.uid()) is not null and (select auth.jwt()->>'is_anonymous')='false');
create policy participants_read on public.investlab_phase25_shares for select to authenticated
 using (audience='members' or owner_id=(select auth.uid()) or recipient_id=(select auth.uid()));
create policy owner_only on public.investlab_phase25_shares for insert to authenticated
 with check (owner_id=(select auth.uid()));
create policy owner_revoke on public.investlab_phase25_shares for delete to authenticated
 using (owner_id=(select auth.uid()));
