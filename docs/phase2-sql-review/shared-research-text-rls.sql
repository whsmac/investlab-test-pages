-- D1/D2 candidate, NOT a migration, not approved for application to TEST.
-- Requirements 17, 24-29, 25-14~25-23. Text-only initial storage contract.
-- Reuses existing trusted membership helper. Do not weaken private tables.
-- Attachments, transactional multi-parent creation, account lifecycle and moderation
-- remain separate follow-ups. No personal ledger or cash payload columns.
create table public.investlab_shared_research_entries (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null default auth.uid(),
 entry_kind text not null default 'research'
   check (entry_kind in ('research','feedback','derived','ai_answer')),
 body text not null check (length(btrim(body)) between 1 and 30000),
 source_module text check (source_module is null or source_module ~ '^(0[1-9]|1[0-4])$'),
 created_at timestamptz not null default clock_timestamp()
);
create table public.investlab_shared_research_links (
 entry_id uuid not null references public.investlab_shared_research_entries(id) on delete restrict,
 source_entry_id uuid not null references public.investlab_shared_research_entries(id) on delete restrict,
 created_at timestamptz not null default clock_timestamp(),
 primary key (entry_id, source_entry_id),
 check (entry_id <> source_entry_id)
);
create index investlab_shared_research_entries_created_idx on public.investlab_shared_research_entries(created_at desc);
create index investlab_shared_research_entries_author_idx on public.investlab_shared_research_entries(author_id);
create index investlab_shared_research_links_source_idx on public.investlab_shared_research_links(source_entry_id);

alter table public.investlab_shared_research_entries enable row level security;
alter table public.investlab_shared_research_entries force row level security;
alter table public.investlab_shared_research_links enable row level security;
alter table public.investlab_shared_research_links force row level security;

revoke all on public.investlab_shared_research_entries, public.investlab_shared_research_links from public, anon, authenticated, service_role;
grant select on public.investlab_shared_research_entries, public.investlab_shared_research_links to authenticated;
-- Server assigns identity, timestamp and ID. Client cannot forge these columns.
grant insert (entry_kind,body,source_module) on public.investlab_shared_research_entries to authenticated;
grant insert (entry_id,source_entry_id) on public.investlab_shared_research_links to authenticated;

create policy shared_entries_active_read on public.investlab_shared_research_entries
 for select to authenticated using (
  (select auth.uid()) is not null and (select investlab_members_private.active_member_session())
 );
create policy shared_entries_own_append on public.investlab_shared_research_entries
 for insert to authenticated with check (
  (select auth.uid()) = author_id and (select investlab_members_private.active_member_session())
 );
create policy shared_links_active_read on public.investlab_shared_research_links
 for select to authenticated using (
  (select auth.uid()) is not null and (select investlab_members_private.active_member_session())
 );
create policy shared_links_own_append on public.investlab_shared_research_links
 for insert to authenticated with check (
  (select auth.uid()) is not null and (select investlab_members_private.active_member_session())
  and exists (
   select 1 from public.investlab_shared_research_entries target
   join public.investlab_shared_research_entries source on source.id = source_entry_id
   where target.id = entry_id and target.author_id = (select auth.uid())
     and source.created_at < target.created_at
  )
 );
-- No update/delete grants or policies. Corrections and copies are new records.
-- Real membership helper is not replaced. No schema changes to existing tables.
