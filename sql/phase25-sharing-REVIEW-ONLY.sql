-- Isolated test schema. No live migration or automatic registration.
begin;
create table public.investlab_phase25_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  check (owner_id <> recipient_id),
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
grant select,delete,insert(recipient_id,payload) on public.investlab_phase25_shares to authenticated;
create policy participants_read on public.investlab_phase25_shares for select to authenticated
 using (owner_id=(select auth.uid()) or recipient_id=(select auth.uid()));
create policy owner_only on public.investlab_phase25_shares for insert to authenticated
 with check (owner_id=(select auth.uid()));
create policy owner_revoke on public.investlab_phase25_shares for delete to authenticated
 using (owner_id=(select auth.uid()));
commit;
