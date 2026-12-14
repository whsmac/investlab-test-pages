-- D9 foundation candidate V2. Disposable PostgreSQL review ONLY; NOT a migration.
-- Alternative to shared-research-text-rls.sql V1, do NOT apply both.
-- Existing trusted membership helper required. No private investment-table changes.
-- Single immutable entry contains all source IDs so publication is atomic.
create table public.investlab_shared_research_entries (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null default auth.uid(),
 request_id uuid not null,
 entry_kind text not null default 'research' check (entry_kind in ('research','feedback','derived','ai_answer')),
 title text not null default '' check (length(title)<=160),
 body text not null check (length(btrim(body)) between 1 and 30000 and length(body)<=30000),
 topic text not null default 'other' check(topic in ('liquidity','rates','credit','earnings','market','technology','other')),
 ticker text check(ticker in ('NDX','SPX','MSFT','GOOGL','AMZN','META','TSLA','SPCX','NVDA')),
 source_module text check(source_module ~ '^(0[1-9]|1[0-4])$'),
 published_date date check(published_date >= date '1990-01-01' and published_date <= date '9999-12-31'),
 parent_ids uuid[] not null default '{}'::uuid[],
 created_at timestamptz not null default clock_timestamp(),
 unique(author_id,request_id),
 check(coalesce(array_ndims(parent_ids),1)=1 and cardinality(parent_ids)<=10),
 check((entry_kind='research' and cardinality(parent_ids)=0) or
       (entry_kind='feedback' and cardinality(parent_ids)=1) or
       (entry_kind in ('derived','ai_answer') and cardinality(parent_ids)>=1))
);
create index investlab_shared_research_created_idx on public.investlab_shared_research_entries(created_at desc,id);
create index investlab_shared_research_topic_idx on public.investlab_shared_research_entries(topic,created_at desc);
create index investlab_shared_research_author_idx on public.investlab_shared_research_entries(author_id,created_at desc);
create index investlab_shared_research_parent_idx on public.investlab_shared_research_entries using gin(parent_ids);
alter table public.investlab_shared_research_entries enable row level security;
alter table public.investlab_shared_research_entries force row level security;
revoke all on public.investlab_shared_research_entries from public, anon, authenticated, service_role;
grant select on public.investlab_shared_research_entries to authenticated;
grant insert(request_id,entry_kind,title,body,topic,ticker,source_module,published_date,parent_ids) on public.investlab_shared_research_entries to authenticated;
create policy shared_v2_read on public.investlab_shared_research_entries for select to authenticated using (
 (select auth.uid()) is not null and (select investlab_members_private.active_member_session())
);
create policy shared_v2_append on public.investlab_shared_research_entries for insert to authenticated with check (
 author_id=(select auth.uid()) and (select investlab_members_private.active_member_session())
);
-- Invoker trigger validates every direct insert, not only the preferred client path.
-- Parent references must already be visible and strictly older; no self/cycle.
-- Array references do not create FK protection against privileged administrative deletion;
-- account/record deletion, moderation and retention require a separate design before deployment.
create function public.investlab_shared_validate_parents() returns trigger
 language plpgsql security invoker set search_path='' as $$
 declare n integer;
 begin
  if array_position(new.parent_ids,null::uuid) is not null then raise exception 'null parent' using errcode='23514'; end if;
  if (select count(distinct x) from unnest(new.parent_ids) as p(x))<>cardinality(new.parent_ids) then raise exception 'duplicate parent' using errcode='23514'; end if;
  select count(*) into n from public.investlab_shared_research_entries e
   where e.id=any(new.parent_ids) and e.created_at<new.created_at;
  if n<>cardinality(new.parent_ids) then raise exception 'parent unavailable or not earlier' using errcode='23514'; end if;
  return new;
 end $$;
revoke all on function public.investlab_shared_validate_parents() from public,anon,authenticated,service_role;
create trigger shared_v2_validate_parents before insert on public.investlab_shared_research_entries
 for each row execute function public.investlab_shared_validate_parents();
-- No independent writable links; read-only derived projection respects underlying RLS.
create view public.investlab_shared_research_links with (security_invoker=true) as
 select e.id as entry_id,p.source_entry_id,e.created_at
 from public.investlab_shared_research_entries e cross join lateral unnest(e.parent_ids) as p(source_entry_id);
revoke all on public.investlab_shared_research_links from public,anon,authenticated,service_role;
grant select on public.investlab_shared_research_links to authenticated;
-- Bounded literal substring search (Korean included), registered timestamps half-open.
-- No search of private tables or automatic promotion to model inputs.
create function public.investlab_shared_research_search(
 p_query text default '', p_topic text default null, p_author uuid default null,
 p_from timestamptz default null, p_to timestamptz default null,
 p_ticker text default null, p_module text default null, p_limit integer default 50
) returns setof public.investlab_shared_research_entries
 language plpgsql stable security invoker set search_path='' as $$
 begin
  if p_query is null or length(p_query)>200 or p_limit is null or p_limit not between 1 and 100 or
     (p_from is not null and p_to is not null and p_from>=p_to) then
   raise exception 'invalid search scope' using errcode='22023';
  end if;
  return query select e.* from public.investlab_shared_research_entries e
   where (p_topic is null or e.topic=p_topic) and (p_author is null or e.author_id=p_author)
    and (p_from is null or e.created_at>=p_from) and (p_to is null or e.created_at<p_to)
    and (p_ticker is null or e.ticker=p_ticker) and (p_module is null or e.source_module=p_module)
    and strpos(lower(e.title||' '||e.body),lower(btrim(p_query)))>0
   order by e.created_at desc,e.id desc limit p_limit;
 end $$;
revoke all on function public.investlab_shared_research_search(text,text,uuid,timestamptz,timestamptz,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.investlab_shared_research_search(text,text,uuid,timestamptz,timestamptz,text,text,integer) to authenticated;
-- No client UPDATE/DELETE or model-eligibility column. No attachments, email, automatic publication.
