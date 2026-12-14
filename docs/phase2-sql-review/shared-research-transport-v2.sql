-- Review-only extension to V2 candidate, not a migration. No elevated privileges.
-- Caller identity is checked inside the same DB operation, not just in the browser.
create function public.investlab_shared_member_gate(p_expected uuid) returns boolean
 language sql stable security invoker set search_path='' as $$
 select coalesce(p_expected=(select auth.uid()) and (select investlab_members_private.active_member_session()),false)
$$;
revoke all on function public.investlab_shared_member_gate(uuid) from public,anon,authenticated,service_role;
grant execute on function public.investlab_shared_member_gate(uuid) to authenticated;

create function public.investlab_shared_publish_v2(p_expected uuid,p_payload jsonb)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
 declare r public.investlab_shared_research_entries%rowtype; inserted boolean; parents uuid[];
 begin
  if not public.investlab_shared_member_gate(p_expected) then raise exception 'member denied' using errcode='42501'; end if;
  if p_payload is null or jsonb_typeof(p_payload)<>'object' then raise exception 'invalid payload' using errcode='22023'; end if;
  if (select count(*) from jsonb_object_keys(p_payload))<>9 or
     not (p_payload ?& array['request_id','entry_kind','title','body','topic','ticker','source_module','published_date','parent_ids']) or
     jsonb_typeof(p_payload->'parent_ids')<>'array' or
     exists(select 1 from jsonb_each(p_payload) as j(k,val) where k<>'parent_ids' and jsonb_typeof(val) not in ('string','null')) then
   raise exception 'invalid payload' using errcode='22023';
  end if;
  if jsonb_array_length(p_payload->'parent_ids')>10 or exists(select 1 from jsonb_array_elements(p_payload->'parent_ids') x where jsonb_typeof(x)<>'string') then raise exception 'invalid parents' using errcode='22023'; end if;
  select coalesce(array_agg(x::uuid order by x::uuid),'{}'::uuid[]) into parents from jsonb_array_elements_text(p_payload->'parent_ids') x;
  if p_payload->'parent_ids'<>to_jsonb(parents) then raise exception 'noncanonical parents' using errcode='22023'; end if;
  insert into public.investlab_shared_research_entries(request_id,entry_kind,title,body,topic,ticker,source_module,published_date,parent_ids)
   values((p_payload->>'request_id')::uuid,p_payload->>'entry_kind',p_payload->>'title',p_payload->>'body',p_payload->>'topic',p_payload->>'ticker',p_payload->>'source_module',(p_payload->>'published_date')::date,parents)
   on conflict(author_id,request_id) do nothing returning * into r;
  inserted:=found;
  if not inserted then
   select * into r from public.investlab_shared_research_entries e where e.author_id=p_expected and e.request_id=(p_payload->>'request_id')::uuid;
   if not found then raise exception 'retry unresolved' using errcode='40001'; end if;
  end if;
  if r.author_id is distinct from p_expected or (to_jsonb(r)-array['id','author_id','created_at']) is distinct from p_payload then
   raise exception 'request payload conflict' using errcode='22023';
  end if;
  return jsonb_build_object('entry',to_jsonb(r),'duplicate',not inserted);
 end $$;
revoke all on function public.investlab_shared_publish_v2(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.investlab_shared_publish_v2(uuid,jsonb) to authenticated;

create function public.investlab_shared_search_v2(p_expected uuid,p_query text default '',p_topic text default null,p_author uuid default null,p_from timestamptz default null,p_to timestamptz default null,p_ticker text default null,p_module text default null,p_limit integer default 50)
 returns setof public.investlab_shared_research_entries language plpgsql stable security invoker set search_path='' as $$
 begin
  if not public.investlab_shared_member_gate(p_expected) then raise exception 'member denied' using errcode='42501'; end if;
  return query select * from public.investlab_shared_research_search(p_query,p_topic,p_author,p_from,p_to,p_ticker,p_module,p_limit);
 end $$;
revoke all on function public.investlab_shared_search_v2(uuid,text,text,uuid,timestamptz,timestamptz,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.investlab_shared_search_v2(uuid,text,text,uuid,timestamptz,timestamptz,text,text,integer) to authenticated;

-- D9-A3: direct parent/child navigation; recursive exploration is explicit.
-- Bounded pages, immutable visible rows only, never private attachments.
create function public.investlab_shared_links_review(p_expected uuid,p_entry uuid,p_direction text default 'children',p_limit integer default 20,p_offset integer default 0)
 returns setof public.investlab_shared_research_entries language plpgsql stable security invoker set search_path='' as $$
 begin
  if not public.investlab_shared_member_gate(p_expected) then raise exception 'member denied' using errcode='42501'; end if;
  if p_entry is null or p_direction is null or p_direction not in ('self','parents','children') or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000 then raise exception 'invalid link scope' using errcode='22023'; end if;
  if not exists(select 1 from public.investlab_shared_research_entries where id=p_entry) then raise exception 'entry unavailable' using errcode='22023'; end if;
  return query select e.* from public.investlab_shared_research_entries e
   where (p_direction='self' and e.id=p_entry)
    or (p_direction='parents' and e.id=any((select x.parent_ids from public.investlab_shared_research_entries x where x.id=p_entry)::uuid[]))
    or (p_direction='children' and e.parent_ids @> array[p_entry])
   order by e.created_at desc,e.id desc limit p_limit offset p_offset;
 end $$;
revoke all on function public.investlab_shared_links_review(uuid,uuid,text,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.investlab_shared_links_review(uuid,uuid,text,integer,integer) to authenticated;
