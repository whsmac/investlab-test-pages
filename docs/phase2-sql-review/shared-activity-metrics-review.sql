-- D9-A2 review ONLY. Requires V2 and personal-state review. No live migration.
-- Dedicated non-login role, narrow privileges and RLS, no BYPASSRLS.
-- Install owner must be authorized to create/assign this role in disposable DB.
create role investlab_activity_reader_review nologin nobypassrls;
create schema investlab_activity_private_review;
revoke all on schema investlab_activity_private_review from public,anon,authenticated,service_role;
grant usage on schema investlab_activity_private_review to authenticated,investlab_activity_reader_review;
grant usage on schema public,auth,investlab_members_private to investlab_activity_reader_review;
grant execute on function auth.uid(),investlab_members_private.active_member_session(),public.investlab_shared_member_gate(uuid) to investlab_activity_reader_review;
create table public.investlab_shared_view_review (
 user_id uuid not null default auth.uid(),
 request_id uuid not null,
 entry_id uuid not null references public.investlab_shared_research_entries(id) on delete cascade,
 viewed_at timestamptz not null default clock_timestamp(),
 primary key(user_id,request_id)
);
create index shared_view_entry_review_idx on public.investlab_shared_view_review(entry_id,user_id);
create index shared_read_entry_review_idx on public.investlab_shared_read_review(entry_id,user_id);
alter table public.investlab_shared_view_review enable row level security;
alter table public.investlab_shared_view_review force row level security;
revoke all on public.investlab_shared_view_review from public,anon,authenticated,service_role;
grant select on public.investlab_shared_view_review to authenticated;
grant insert(request_id,entry_id) on public.investlab_shared_view_review to authenticated;
create policy view_own_read on public.investlab_shared_view_review for select to authenticated using(user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()));
create policy view_own_insert on public.investlab_shared_view_review for insert to authenticated with check(user_id=(select auth.uid()) and (select investlab_members_private.active_member_session()) and exists(select 1 from public.investlab_shared_research_entries e where e.id=entry_id));
-- Count only explicit opens, not list renders. Reuse request UUID when retrying.
create function public.investlab_shared_record_view_review(p_expected uuid,p_entry uuid,p_request uuid)
 returns boolean language plpgsql volatile security invoker set search_path='' as $$
 declare actual uuid;
 begin
  if not public.investlab_shared_member_gate(p_expected) then raise exception 'membership required' using errcode='42501'; end if;
  if p_entry is null or p_request is null or not exists(select 1 from public.investlab_shared_research_entries where id=p_entry) then raise exception 'invalid view' using errcode='22023'; end if;
  insert into public.investlab_shared_view_review(request_id,entry_id) values(p_request,p_entry) on conflict(user_id,request_id) do nothing;
  select entry_id into actual from public.investlab_shared_view_review where user_id=p_expected and request_id=p_request;
  if actual is distinct from p_entry then raise exception 'conflicting view retry' using errcode='22023'; end if;
  perform public.investlab_shared_mark_read_review(p_expected,p_entry);
  return true;
 end $$;
revoke all on function public.investlab_shared_record_view_review(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.investlab_shared_record_view_review(uuid,uuid,uuid) to authenticated;
-- Restricted aggregate role can read only these three relations, not interests or private ledgers.
grant select on public.investlab_shared_view_review,public.investlab_shared_read_review,public.investlab_shared_research_entries to investlab_activity_reader_review;
create policy activity_aggregate_views on public.investlab_shared_view_review for select to investlab_activity_reader_review using((select auth.uid()) is not null and (select investlab_members_private.active_member_session()));
create policy activity_aggregate_reads on public.investlab_shared_read_review for select to investlab_activity_reader_review using((select auth.uid()) is not null and (select investlab_members_private.active_member_session()));
create policy activity_aggregate_entries on public.investlab_shared_research_entries for select to investlab_activity_reader_review using((select auth.uid()) is not null and (select investlab_members_private.active_member_session()));
-- Private schema definer is owned by narrow role, never postgres. Public invoker wrapper.
create function investlab_activity_private_review.aggregate_one(p_expected uuid,p_entry uuid)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
 begin
  if not public.investlab_shared_member_gate(p_expected) then raise exception 'membership required' using errcode='42501'; end if;
  if p_entry is null or not exists(select 1 from public.investlab_shared_research_entries where id=p_entry) then raise exception 'invalid entry' using errcode='22023'; end if;
  return jsonb_build_object('entryId',p_entry,
   'viewCount',(select count(*) from public.investlab_shared_view_review v where v.entry_id=p_entry),
   'uniqueReaders',(select count(*) from public.investlab_shared_read_review r where r.entry_id=p_entry),
   'feedbackCount',(select count(*) from public.investlab_shared_research_entries e where e.entry_kind='feedback' and p_entry=any(e.parent_ids)),
   'discussionParticipants',(select count(distinct e.author_id) from public.investlab_shared_research_entries e where e.entry_kind='feedback' and p_entry=any(e.parent_ids)),
   'derivedCount',(select count(*) from public.investlab_shared_research_entries e where e.entry_kind='derived' and p_entry=any(e.parent_ids)),
   'researchImportance',null,'modelEligible',false);
 end $$;
revoke all on function investlab_activity_private_review.aggregate_one(uuid,uuid) from public,anon,authenticated,service_role;
grant create on schema investlab_activity_private_review to investlab_activity_reader_review;
alter function investlab_activity_private_review.aggregate_one(uuid,uuid) owner to investlab_activity_reader_review;
revoke create on schema investlab_activity_private_review from investlab_activity_reader_review;
grant execute on function investlab_activity_private_review.aggregate_one(uuid,uuid) to authenticated;
create function public.investlab_shared_activity_review(p_expected uuid,p_entry uuid)
 returns jsonb language sql stable security invoker set search_path='' as $$
 select investlab_activity_private_review.aggregate_one(p_expected,p_entry)
$$;
revoke all on function public.investlab_shared_activity_review(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.investlab_shared_activity_review(uuid,uuid) to authenticated;
-- Direct owner insert remains possible, counts are engagement signals, not trusted evidence.
-- Small-group inference, rate limiting, retention, historical reads and actual session gate require review before activation.
