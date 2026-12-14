-- D9-A1 disposable PostgreSQL review only; requires V2 shared research foundation.
-- Not a migration. Personal state is never part of the shared research record.
create table public.investlab_shared_interest_review (
 user_id uuid not null default auth.uid(),
 entry_id uuid not null references public.investlab_shared_research_entries(id) on delete cascade,
 primary key(user_id,entry_id)
);
create table public.investlab_shared_read_review (
 user_id uuid not null default auth.uid(),
 entry_id uuid not null references public.investlab_shared_research_entries(id) on delete cascade,
 first_read_at timestamptz not null default clock_timestamp(),
 primary key(user_id,entry_id)
);
alter table public.investlab_shared_interest_review enable row level security;
alter table public.investlab_shared_read_review enable row level security;
alter table public.investlab_shared_interest_review force row level security;
alter table public.investlab_shared_read_review force row level security;
revoke all on public.investlab_shared_interest_review,public.investlab_shared_read_review from public,anon,authenticated,service_role;
grant select on public.investlab_shared_interest_review,public.investlab_shared_read_review to authenticated;
grant insert(entry_id) on public.investlab_shared_interest_review,public.investlab_shared_read_review to authenticated;
grant delete on public.investlab_shared_interest_review to authenticated;
create policy interest_own_read on public.investlab_shared_interest_review for select to authenticated using(user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()));
create policy interest_own_insert on public.investlab_shared_interest_review for insert to authenticated with check(user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()) and exists(select 1 from public.investlab_shared_research_entries e where e.id=entry_id));
create policy interest_own_delete on public.investlab_shared_interest_review for delete to authenticated using(user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()));
create policy read_own_select on public.investlab_shared_read_review for select to authenticated using(user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()));
create policy read_own_insert on public.investlab_shared_read_review for insert to authenticated with check(user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()) and exists(select 1 from public.investlab_shared_research_entries e where e.id=entry_id));
-- Explicit desired state, not toggle: retry is idempotent. First read cannot be overwritten.
create function public.investlab_shared_set_interest_review(p_expected uuid,p_entry uuid,p_saved boolean)
 returns boolean language plpgsql volatile security invoker set search_path='' as $$
 begin
  if not public.investlab_shared_member_gate(p_expected) then raise exception 'membership required' using errcode='42501'; end if;
  if p_entry is null or p_saved is null or not exists(select 1 from public.investlab_shared_research_entries where id=p_entry) then raise exception 'entry unavailable' using errcode='22023'; end if;
  if p_saved then insert into public.investlab_shared_interest_review(entry_id) values(p_entry) on conflict(user_id,entry_id) do nothing;
  else delete from public.investlab_shared_interest_review where user_id=p_expected and entry_id=p_entry; end if;
  return p_saved;
 end $$;
create function public.investlab_shared_mark_read_review(p_expected uuid,p_entry uuid)
 returns boolean language plpgsql volatile security invoker set search_path='' as $$
 begin
  if not public.investlab_shared_member_gate(p_expected) then raise exception 'membership required' using errcode='42501'; end if;
  if p_entry is null or not exists(select 1 from public.investlab_shared_research_entries where id=p_entry) then raise exception 'entry unavailable' using errcode='22023'; end if;
  insert into public.investlab_shared_read_review(entry_id) values(p_entry) on conflict(user_id,entry_id) do nothing;
  return true;
 end $$;
create function public.investlab_shared_personal_state_review(p_expected uuid,p_entries uuid[])
 returns table(entry_id uuid,saved boolean,has_read boolean) language plpgsql stable security invoker set search_path='' as $$
 begin
  if not public.investlab_shared_member_gate(p_expected) then raise exception 'membership required' using errcode='42501'; end if;
  if p_entries is null or cardinality(p_entries)>100 or array_position(p_entries,null::uuid) is not null then raise exception 'invalid scope' using errcode='22023'; end if;
  return query select e.id,exists(select 1 from public.investlab_shared_interest_review s where s.user_id=p_expected and s.entry_id=e.id),exists(select 1 from public.investlab_shared_read_review r where r.user_id=p_expected and r.entry_id=e.id)
   from public.investlab_shared_research_entries e where e.id=any(p_entries) order by e.id;
 end $$;
revoke all on function public.investlab_shared_set_interest_review(uuid,uuid,boolean),public.investlab_shared_mark_read_review(uuid,uuid),public.investlab_shared_personal_state_review(uuid,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.investlab_shared_set_interest_review(uuid,uuid,boolean),public.investlab_shared_mark_read_review(uuid,uuid),public.investlab_shared_personal_state_review(uuid,uuid[]) to authenticated;
-- No aggregate metrics, actual SDK or cross-device activation yet. Retention and account deletion review pending.
