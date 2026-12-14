\set ON_ERROR_STOP on
-- Disposable PostgreSQL ONLY. V2 tested separately from V1.
begin;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema investlab_members_private;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function investlab_members_private.active_member_session() returns boolean language sql stable as $$
 select coalesce(current_setting('fixture.active_member',true)='true',false)
$$;
grant usage on schema public,auth to anon,authenticated;
grant usage on schema investlab_members_private to authenticated;
revoke all on function investlab_members_private.active_member_session() from public;
grant execute on function investlab_members_private.active_member_session() to authenticated;
\ir ../../docs/phase2-sql-review/shared-research-atomic-v2-rls.sql
\ir ../../docs/phase2-sql-review/shared-research-transport-v2.sql
\ir ../../docs/phase2-sql-review/shared-personal-state-review.sql
\ir ../../docs/phase2-sql-review/shared-activity-metrics-review.sql
\ir ../../docs/phase2-sql-review/shared-evidence-metadata-review.sql
\ir ../../docs/phase2-sql-review/evidence-storage-reservation-review.sql
create table public.fixture_private_ledger(user_id uuid not null, body text not null);
alter table public.fixture_private_ledger enable row level security;
grant select on public.fixture_private_ledger to authenticated;
create policy own_private on public.fixture_private_ledger for select to authenticated using(user_id=auth.uid());
insert into public.fixture_private_ledger values('00000000-0000-0000-0000-000000000001','개인 잔고 fixture');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select set_config('fixture.active_member','true',false);
insert into public.investlab_shared_research_entries(request_id,body,title,topic,ticker,source_module)
 values('10000000-0000-0000-0000-000000000001','금리 연구','첫 원본','rates','NDX','08');
insert into public.investlab_shared_research_entries(request_id,body,topic,ticker,source_module)
 values('10000000-0000-0000-0000-000000000002','시장 연구','market','SPX','12');
do $$ begin
 if (select count(*) from public.investlab_shared_research_search())<>2 then raise exception 'empty search'; end if;
 if (select count(*) from public.investlab_shared_research_search(p_query=>'금리',p_topic=>'rates',p_ticker=>'NDX',p_module=>'08'))<>1 then raise exception 'filtered search'; end if;
 if exists(select 1 from public.investlab_shared_research_search(p_query=>'%')) then raise exception 'wildcard not literal'; end if;
 if exists(select 1 from public.investlab_shared_research_search(p_from=>clock_timestamp()+interval '1 day')) then raise exception 'date filter'; end if;
 begin perform 1 from public.investlab_shared_research_search(p_limit=>101); raise exception 'limit allowed'; exception when invalid_parameter_value then null; end;
 begin insert into public.investlab_shared_research_entries(request_id,body) values('10000000-0000-0000-0000-000000000001','duplicate'); raise exception 'retry duplicated'; exception when unique_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ begin
 if (select count(*) from public.investlab_shared_research_search(p_author=>'00000000-0000-0000-0000-000000000001'))<>2 then raise exception 'B shared read'; end if;
 if exists(select 1 from public.fixture_private_ledger) then raise exception 'private leak'; end if;
 begin update public.investlab_shared_research_entries set body='bad'; raise exception 'update allowed'; exception when insufficient_privilege then null; end;
 begin delete from public.investlab_shared_research_entries; raise exception 'delete allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.investlab_shared_research_entries(request_id,body,author_id) values(gen_random_uuid(),'bad','00000000-0000-0000-0000-000000000001'); raise exception 'author forgery'; exception when insufficient_privilege then null; end;
end $$;
insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids)
 select gen_random_uuid(),'feedback','반론',array[id] from public.investlab_shared_research_entries where title='첫 원본';
insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids)
 select gen_random_uuid(),'derived','종합 연구',array_agg(id order by id) from public.investlab_shared_research_entries where entry_kind='research';
do $$ declare a uuid; begin
 select id into a from public.investlab_shared_research_entries where title='첫 원본';
 if (select count(*) from public.investlab_shared_research_links)<>3 then raise exception 'source links'; end if;
 if (select count(*) from public.investlab_shared_research_search(p_query=>'반론'))<>1 then raise exception 'feedback search'; end if;
 begin insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids) values(gen_random_uuid(),'derived','bad',array[a,a]); raise exception 'duplicate parent allowed'; exception when check_violation then null; end;
 begin insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids) values(gen_random_uuid(),'derived','bad',array[a,'99999999-9999-9999-9999-999999999999'::uuid]); raise exception 'missing parent allowed'; exception when check_violation then null; end;
 begin insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids) values(gen_random_uuid(),'feedback','bad',array[null::uuid]); raise exception 'null parent allowed'; exception when check_violation then null; end;
 begin insert into public.investlab_shared_research_entries(request_id,entry_kind,body) values(gen_random_uuid(),'feedback','orphan'); raise exception 'orphan allowed'; exception when check_violation then null; end;
 if (select count(*) from public.investlab_shared_research_entries)<>4 then raise exception 'failed inserts left records'; end if;
 if has_table_privilege(current_user,'public.investlab_shared_research_links','INSERT') then raise exception 'direct link insert grant'; end if;
 begin insert into public.investlab_shared_research_links(entry_id,source_entry_id,created_at) values(a,a,clock_timestamp()); raise exception 'direct link write allowed'; exception when insufficient_privilege or object_not_in_prerequisite_state or feature_not_supported then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ begin
 if not exists(select 1 from public.investlab_shared_research_entries where body='금리 연구') then raise exception 'original changed'; end if;
 if (select count(*) from public.investlab_shared_research_search())<>4 then raise exception 'A cannot read B'; end if;
 begin update public.investlab_shared_research_entries set body='bad' where author_id=auth.uid(); raise exception 'own original changed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('fixture.active_member','false',false);
do $$ begin
 if exists(select 1 from public.investlab_shared_research_search()) or exists(select 1 from public.investlab_shared_research_links) then raise exception 'inactive leak'; end if;
 begin insert into public.investlab_shared_research_entries(request_id,body) values(gen_random_uuid(),'inactive'); raise exception 'inactive write'; exception when insufficient_privilege then null; end;
end $$;
select set_config('fixture.active_member','true',false);
select set_config('request.jwt.claim.sub','',false);
do $$ begin
 if exists(select 1 from public.investlab_shared_research_search()) then raise exception 'missing uid leak'; end if;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from public.investlab_shared_research_search(); raise exception 'anon search'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.investlab_shared_research_links; raise exception 'anon links'; exception when insufficient_privilege then null; end;
 begin insert into public.investlab_shared_research_entries(request_id,body) values(gen_random_uuid(),'anon'); raise exception 'anon insert'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Transport extension: authenticated identity, exact replay, conflicts, membership.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select set_config('fixture.active_member','true',false);
do $$ declare a uuid:=auth.uid(); b uuid:='00000000-0000-0000-0000-000000000002'; p jsonb; x jsonb; y jsonb; begin
 p:='{"request_id":"10000000-0000-0000-0000-000000000009","entry_kind":"research","title":"","body":"transport fixture","topic":"other","ticker":null,"source_module":"13","published_date":null,"parent_ids":[]}'::jsonb;
 x:=public.investlab_shared_publish_v2(a,p); y:=public.investlab_shared_publish_v2(a,p);
 if x->>'duplicate'<>'false' or y->>'duplicate'<>'true' or x->'entry'<>y->'entry' or x->'entry'->>'author_id'<>a::text then raise exception 'retry identity'; end if;
 if (select count(*) from public.investlab_shared_search_v2(a,p_query=>'transport fixture'))<>1 then raise exception 'retry duplicate'; end if;
 begin perform public.investlab_shared_publish_v2(a,p||'{"body":"changed"}'); raise exception 'conflict allowed'; exception when invalid_parameter_value then null; end;
 begin perform public.investlab_shared_publish_v2(b,p); raise exception 'wrong author allowed'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_shared_publish_v2(a,p||'{"private_balance":"x"}'); raise exception 'extra field allowed'; exception when invalid_parameter_value then null; end;
 begin perform 1 from public.investlab_shared_search_v2(b); raise exception 'wrong search identity'; exception when insufficient_privilege then null; end;
end $$;
select set_config('fixture.active_member','false',false);
do $$ begin
 if public.investlab_shared_member_gate(auth.uid()) then raise exception 'inactive gate'; end if;
 begin perform 1 from public.investlab_shared_search_v2(auth.uid()); raise exception 'inactive search'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_shared_publish_v2(auth.uid(),'{}'); raise exception 'inactive publish'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform public.investlab_shared_member_gate(null); raise exception 'anon gate'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_shared_publish_v2(null,'{}'); raise exception 'anon publish'; exception when insufficient_privilege then null; end;
end $$;
reset role;
-- A1 owner-only interest and immutable first-read state.
set role authenticated;
select set_config('fixture.active_member','true',false);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ declare e uuid; t timestamptz; begin
 select id into e from public.investlab_shared_research_entries where title='첫 원본';
 if exists(select 1 from public.investlab_shared_personal_state_review(auth.uid(),array[e]) where saved or has_read) then raise exception 'initial state'; end if;
 perform public.investlab_shared_set_interest_review(auth.uid(),e,true);
 perform public.investlab_shared_set_interest_review(auth.uid(),e,true);
 perform public.investlab_shared_mark_read_review(auth.uid(),e);
 select first_read_at into t from public.investlab_shared_read_review where entry_id=e;
 perform public.investlab_shared_mark_read_review(auth.uid(),e);
 if (select count(*) from public.investlab_shared_interest_review)<>1 or (select count(*) from public.investlab_shared_read_review)<>1 or (select first_read_at from public.investlab_shared_read_review where entry_id=e) is distinct from t then raise exception 'idempotent state'; end if;
 if not exists(select 1 from public.investlab_shared_personal_state_review(auth.uid(),array[e]) where saved and has_read) then raise exception 'saved/read missing'; end if;
 begin update public.investlab_shared_read_review set first_read_at=clock_timestamp(); raise exception 'read overwrite'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_shared_mark_read_review(auth.uid(),'99999999-9999-9999-9999-999999999999'); raise exception 'unknown entry'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ declare e uuid; begin
 select id into e from public.investlab_shared_research_entries where title='첫 원본';
 if exists(select 1 from public.investlab_shared_interest_review) or exists(select 1 from public.investlab_shared_read_review) then raise exception 'other member leak'; end if;
 if exists(select 1 from public.investlab_shared_personal_state_review(auth.uid(),array[e]) where saved or has_read) then raise exception 'other member state leak'; end if;
 begin perform public.investlab_shared_set_interest_review('00000000-0000-0000-0000-000000000001',e,false); raise exception 'owner forgery'; exception when insufficient_privilege then null; end;
 begin insert into public.investlab_shared_interest_review(user_id,entry_id) values('00000000-0000-0000-0000-000000000001',e); raise exception 'direct owner forgery'; exception when insufficient_privilege then null; end;
 perform public.investlab_shared_mark_read_review(auth.uid(),e);
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ declare e uuid; begin
 select id into e from public.investlab_shared_research_entries where title='첫 원본';
 perform public.investlab_shared_set_interest_review(auth.uid(),e,false);
 if not exists(select 1 from public.investlab_shared_personal_state_review(auth.uid(),array[e]) where not saved and has_read) then raise exception 'un-save altered read'; end if;
end $$;
select set_config('fixture.active_member','false',false);
do $$ begin
 if exists(select 1 from public.investlab_shared_read_review) then raise exception 'inactive leak'; end if;
 begin perform public.investlab_shared_personal_state_review(auth.uid(),array[]::uuid[]); raise exception 'inactive state'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from public.investlab_shared_read_review; raise exception 'anonymous read'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- A1 archive-wide filtering precedes paging: oldest saved record survives 30 newer entries.
set role authenticated;
select set_config('fixture.active_member','true',false);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
insert into public.investlab_shared_research_entries(request_id,title,body)
 values(gen_random_uuid(),'archive fixture old','archive paging fixture');
select pg_sleep(0.01);
insert into public.investlab_shared_research_entries(request_id,title,body)
 select gen_random_uuid(),'archive fixture newer '||n,'archive paging fixture' from generate_series(1,30) n;
do $$ declare old_id uuid; a uuid[]; b uuid[]; begin
 select id into old_id from public.investlab_shared_research_entries where title='archive fixture old';
 perform public.investlab_shared_set_interest_review(auth.uid(),old_id,true);
 if exists(select 1 from public.investlab_shared_filtered_search_review(auth.uid(),'archive paging fixture','all',20,0) where id=old_id) then raise exception 'fixture must exceed first page'; end if;
 if (select count(*) from public.investlab_shared_filtered_search_review(auth.uid(),'archive paging fixture','saved',20,0))<>1 or not exists(select 1 from public.investlab_shared_filtered_search_review(auth.uid(),'archive paging fixture','saved',20,0) where id=old_id) then raise exception 'saved filter applied after limit'; end if;
 select array_agg(id) into a from public.investlab_shared_filtered_search_review(auth.uid(),'archive paging fixture','all',20,0);
 select array_agg(id) into b from public.investlab_shared_filtered_search_review(auth.uid(),'archive paging fixture','all',20,20);
 if cardinality(a)<>20 or cardinality(b)<>11 or a&&b then raise exception 'paging overlap or count'; end if;
 perform public.investlab_shared_mark_read_review(auth.uid(),old_id);
 if exists(select 1 from public.investlab_shared_filtered_search_review(auth.uid(),'archive paging fixture','unread',100,0) where id=old_id) or (select count(*) from public.investlab_shared_filtered_search_review(auth.uid(),'archive paging fixture','unread',100,0))<>30 then raise exception 'unread filter'; end if;
 if exists(select 1 from public.investlab_shared_filtered_search_review(auth.uid(),'%','all',20,0)) then raise exception 'nonliteral search'; end if;
 begin perform 1 from public.investlab_shared_filtered_search_review(auth.uid(),'','saved',20,-1); raise exception 'invalid offset'; exception when invalid_parameter_value then null; end;
 begin perform 1 from public.investlab_shared_filtered_search_review(auth.uid(),'','unknown',20,0); raise exception 'invalid mode'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ begin
 if exists(select 1 from public.investlab_shared_filtered_search_review(auth.uid(),'archive paging fixture','saved',20,0)) then raise exception 'other account saved leak'; end if;
 if (select count(*) from public.investlab_shared_filtered_search_review(auth.uid(),'archive paging fixture','unread',100,0))<>31 then raise exception 'other account read leak'; end if;
 begin perform 1 from public.investlab_shared_filtered_search_review('00000000-0000-0000-0000-000000000001','','saved',20,0); raise exception 'wrong owner'; exception when insufficient_privilege then null; end;
end $$;
select set_config('fixture.active_member','false',false);
do $$ begin
 begin perform 1 from public.investlab_shared_filtered_search_review(auth.uid(),'','all',20,0); raise exception 'inactive access'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from public.investlab_shared_filtered_search_review(null,'','all',20,0); raise exception 'anonymous access'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- A2 aggregate-only metrics, two independent members and replay protection.
set role authenticated;
select set_config('fixture.active_member','true',false);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
insert into public.investlab_shared_research_entries(request_id,title,body)
 values(gen_random_uuid(),'activity fixture root','activity root fixture');
do $$ declare e uuid; other uuid; m jsonb; begin
 select id into e from public.investlab_shared_research_entries where title='activity fixture root';
 select id into other from public.investlab_shared_research_entries where title='첫 원본';
 perform public.investlab_shared_record_view_review(auth.uid(),e,'20000000-0000-0000-0000-000000000001');
 perform public.investlab_shared_record_view_review(auth.uid(),e,'20000000-0000-0000-0000-000000000001');
 perform public.investlab_shared_record_view_review(auth.uid(),e,'20000000-0000-0000-0000-000000000002');
 begin perform public.investlab_shared_record_view_review(auth.uid(),other,'20000000-0000-0000-0000-000000000001'); raise exception 'conflicting retry accepted'; exception when invalid_parameter_value then null; end;
 insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids) values
 (gen_random_uuid(),'feedback','activity feedback A1',array[e]),(gen_random_uuid(),'feedback','activity feedback A2',array[e]);
 m:=public.investlab_shared_activity_review(auth.uid(),e);
 if m is distinct from jsonb_build_object('entryId',e,'viewCount',2,'uniqueReaders',1,'feedbackCount',2,'discussionParticipants',1,'derivedCount',0,'researchImportance',null,'modelEligible',false) then raise exception 'A metric mismatch %',m; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ declare e uuid; m jsonb; begin
 select id into e from public.investlab_shared_research_entries where title='activity fixture root';
 if exists(select 1 from public.investlab_shared_view_review) then raise exception 'other view record leak'; end if;
 if exists(select 1 from public.investlab_shared_read_review where entry_id=e) then raise exception 'other read record leak'; end if;
 perform public.investlab_shared_record_view_review(auth.uid(),e,'20000000-0000-0000-0000-000000000001');
 insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids) values
 (gen_random_uuid(),'feedback','activity feedback B1',array[e]),(gen_random_uuid(),'derived','activity derived B1',array[e]);
 m:=public.investlab_shared_activity_review(auth.uid(),e);
 if m is distinct from jsonb_build_object('entryId',e,'viewCount',3,'uniqueReaders',2,'feedbackCount',3,'discussionParticipants',2,'derivedCount',1,'researchImportance',null,'modelEligible',false) then raise exception 'B metric mismatch %',m; end if;
 if (select count(*) from public.investlab_shared_view_review where entry_id=e)<>1 then raise exception 'raw views not isolated'; end if;
 begin perform public.investlab_shared_activity_review('00000000-0000-0000-0000-000000000001',e); raise exception 'forged aggregate identity'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_shared_record_view_review('00000000-0000-0000-0000-000000000001',e,gen_random_uuid()); raise exception 'forged view identity'; exception when insufficient_privilege then null; end;
 begin insert into public.investlab_shared_view_review(user_id,request_id,entry_id) values('00000000-0000-0000-0000-000000000001',gen_random_uuid(),e); raise exception 'direct forged view'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_shared_activity_review(auth.uid(),'99999999-9999-9999-9999-999999999999'); raise exception 'unknown entry'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('fixture.active_member','false',false);
do $$ begin
 if exists(select 1 from public.investlab_shared_view_review) then raise exception 'inactive raw view leak'; end if;
 begin perform public.investlab_shared_activity_review(auth.uid(),null); raise exception 'inactive aggregate'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform public.investlab_shared_activity_review(null,null); raise exception 'anon aggregate'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.investlab_shared_view_review; raise exception 'anon raw view'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_table_privilege('investlab_activity_reader_review','public.fixture_private_ledger','SELECT') or has_table_privilege('investlab_activity_reader_review','public.investlab_shared_interest_review','SELECT') then raise exception 'aggregate role excess privilege'; end if;
 if exists(select 1 from pg_roles where rolname='investlab_activity_reader_review' and (rolcanlogin or rolbypassrls or rolsuper)) then raise exception 'aggregate role elevated'; end if;
end $$;

-- A3 direct lineage navigation, separate from recursive traversal.
set role authenticated;
select set_config('fixture.active_member','true',false);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ declare root_id uuid; feedback_id uuid; ai_id uuid; derived_id uuid; begin
 insert into public.investlab_shared_research_entries(request_id,title,body) values(gen_random_uuid(),'lineage root fixture','lineage root') returning id into root_id;
 insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids) values(gen_random_uuid(),'feedback','lineage feedback',array[root_id]) returning id into feedback_id;
 insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids) values(gen_random_uuid(),'ai_answer','lineage AI answer',array[feedback_id]) returning id into ai_id;
 insert into public.investlab_shared_research_entries(request_id,entry_kind,body,parent_ids) values(gen_random_uuid(),'derived','lineage derived',array[root_id,feedback_id]) returning id into derived_id;
 if (select count(*) from public.investlab_shared_links_review(auth.uid(),root_id,'self'))<>1 then raise exception 'self lookup'; end if;
 if (select count(*) from public.investlab_shared_links_review(auth.uid(),root_id,'children'))<>2 or exists(select 1 from public.investlab_shared_links_review(auth.uid(),root_id,'children') where id=ai_id) then raise exception 'direct children mismatch'; end if;
 if (select count(*) from public.investlab_shared_links_review(auth.uid(),derived_id,'parents'))<>2 then raise exception 'multiple parents missing'; end if;
 if not exists(select 1 from public.investlab_shared_links_review(auth.uid(),feedback_id,'children') where id=ai_id) then raise exception 'nested AI missing'; end if;
 if exists(select 1 from public.investlab_shared_links_review(auth.uid(),root_id,'parents')) then raise exception 'root parents'; end if;
 if (select id from public.investlab_shared_links_review(auth.uid(),root_id,'children',1,0)) is not distinct from (select id from public.investlab_shared_links_review(auth.uid(),root_id,'children',1,1)) then raise exception 'page overlap'; end if;
 begin perform 1 from public.investlab_shared_links_review(auth.uid(),root_id,'invalid'); raise exception 'invalid direction accepted'; exception when invalid_parameter_value then null; end;
 begin perform 1 from public.investlab_shared_links_review(auth.uid(),root_id,'children',101); raise exception 'invalid limit accepted'; exception when invalid_parameter_value then null; end;
 begin perform 1 from public.investlab_shared_links_review(auth.uid(),'99999999-9999-9999-9999-999999999999'); raise exception 'unknown target accepted'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ declare e uuid; begin
 select id into e from public.investlab_shared_research_entries where title='lineage root fixture';
 if (select count(*) from public.investlab_shared_links_review(auth.uid(),e,'children'))<>2 then raise exception 'other member shared links missing'; end if;
 begin perform 1 from public.investlab_shared_links_review('00000000-0000-0000-0000-000000000001',e); raise exception 'forged member'; exception when insufficient_privilege then null; end;
end $$;
select set_config('fixture.active_member','false',false);
do $$ begin
 begin perform 1 from public.investlab_shared_links_review(auth.uid(),null); raise exception 'inactive member'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from public.investlab_shared_links_review(null,null); raise exception 'anonymous links'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- A3 evidence metadata: privileged fixture seed ONLY, never a browser writer.
do $$ declare e uuid; begin
 select id into e from public.investlab_shared_research_entries where title='lineage root fixture';
 insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,source_url)
 values('30000000-0000-0000-0000-000000000001',e,'00000000-0000-0000-0000-000000000001','2026-12-14','url','https://www.youtube.com/watch?v=abcdefghijk');
 insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,file_name,mime,byte_size,sha256)
 values('30000000-0000-0000-0000-000000000002',e,'00000000-0000-0000-0000-000000000001','2026-12-14','file','fixture.pdf','application/pdf',100,repeat('a',64));
 insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,question,answer)
 values('30000000-0000-0000-0000-000000000003',e,'00000000-0000-0000-0000-000000000002','2026-12-14','ai_exchange','fixture question','fixture answer');
 begin insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,source_url) values(gen_random_uuid(),e,auth.uid(),'2026-12-14','url','https://www.youtube.com/watch?v=abcdefghijk'); raise exception 'duplicate URL'; exception when unique_violation then null; end;
 begin insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,file_name,mime,byte_size,sha256) values(gen_random_uuid(),e,auth.uid(),'2026-12-14','file','other.pdf','application/pdf',100,repeat('a',64)); raise exception 'duplicate digest'; exception when unique_violation then null; end;
 begin insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,source_url) values(gen_random_uuid(),e,auth.uid(),'2026-12-14','url','https://example.org/a?token=fixture'); raise exception 'query accepted'; exception when check_violation then null; end;
 begin insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,file_name,mime,byte_size,sha256) values(gen_random_uuid(),e,auth.uid(),'2026-12-14','file','oversize.pdf','application/pdf',10485761,repeat('b',64)); raise exception 'oversize accepted'; exception when check_violation then null; end;
 begin insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,question,answer) values(gen_random_uuid(),e,auth.uid(),'2026-12-14','ai_exchange','fixture',' '); raise exception 'empty answer accepted'; exception when check_violation then null; end;
 begin insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,source_url) values(gen_random_uuid(),'99999999-9999-9999-9999-999999999999',auth.uid(),'2026-12-14','url','https://example.org/a'); raise exception 'orphan evidence'; exception when foreign_key_violation then null; end;
end $$;
set role authenticated;
select set_config('fixture.active_member','true',false);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ begin
 if (select count(*) from public.investlab_shared_evidence_review)<>3 then raise exception 'owner evidence visibility'; end if;
 begin insert into public.investlab_shared_evidence_review(id,entry_id,observed_date,kind,source_url) values(gen_random_uuid(),gen_random_uuid(),'2026-12-14','url','https://example.org/a'); raise exception 'direct insert'; exception when insufficient_privilege then null; end;
 begin update public.investlab_shared_evidence_review set label='forged'; raise exception 'direct update'; exception when insufficient_privilege then null; end;
 begin delete from public.investlab_shared_evidence_review; raise exception 'direct delete'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ begin
 if (select count(*) from public.investlab_shared_evidence_review)<>2 or exists(select 1 from public.investlab_shared_evidence_review where kind='file') then raise exception 'unverified file metadata leak'; end if;
 if exists(select 1 from public.fixture_private_ledger) then raise exception 'private ledger leak'; end if;
end $$;
select set_config('fixture.active_member','false',false);
do $$ begin
 if exists(select 1 from public.investlab_shared_evidence_review) then raise exception 'inactive evidence leak'; end if;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from public.investlab_shared_evidence_review; raise exception 'anonymous evidence access'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- A3 reservation accounting: sequential transaction assertions, not a concurrent-session test.
do $$ declare e uuid; a uuid:='30000000-0000-0000-0000-000000000002'; b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); ra uuid:=gen_random_uuid(); rb uuid:=gen_random_uuid(); rc uuid:=gen_random_uuid(); begin
 select entry_id into e from public.investlab_shared_evidence_review where id=a;
 insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,file_name,mime,byte_size,sha256)
 values(b,e,auth.uid(),'2026-12-14','file','second.pdf','application/pdf',100,repeat('b',64));
 select id into e from public.investlab_shared_research_entries where title='첫 원본';
 insert into public.investlab_shared_evidence_review(id,entry_id,author_id,observed_date,kind,file_name,mime,byte_size,sha256)
 values(c,e,auth.uid(),'2026-12-14','file','same.pdf','application/pdf',100,repeat('a',64));
 update investlab_evidence_storage_private_review.quota set limit_bytes=150 where singleton;
 if investlab_evidence_storage_private_review.reserve(ra,a)<>'reserved' then raise exception 'reserve failed'; end if;
 if investlab_evidence_storage_private_review.reserve(ra,a)<>'reserved' then raise exception 'replay failed'; end if;
 if (select allocated_bytes from investlab_evidence_storage_private_review.quota where singleton)<>100 then raise exception 'replay double charge'; end if;
 begin perform investlab_evidence_storage_private_review.reserve(ra,b); raise exception 'request conflict accepted'; exception when invalid_parameter_value then null; end;
 begin perform investlab_evidence_storage_private_review.reserve(rc,c); raise exception 'duplicate digest accepted'; exception when unique_violation then null; end;
 begin perform investlab_evidence_storage_private_review.reserve(rb,b); raise exception 'quota exceeded accepted'; exception when invalid_parameter_value then null; end;
 perform investlab_evidence_storage_private_review.transition(ra,'reserved','uploading');
 perform investlab_evidence_storage_private_review.transition(ra,'uploading','uncertain');
 begin perform investlab_evidence_storage_private_review.transition(ra,'uncertain','failed'); raise exception 'unconfirmed absence accepted'; exception when invalid_parameter_value then null; end;
 if (select allocated_bytes from investlab_evidence_storage_private_review.quota where singleton)<>100 then raise exception 'uncertain quota released'; end if;
 perform investlab_evidence_storage_private_review.transition(ra,'uncertain','failed',p_absence_confirmed=>true);
 if (select allocated_bytes from investlab_evidence_storage_private_review.quota where singleton)<>0 then raise exception 'failed quota retained'; end if;
 begin perform investlab_evidence_storage_private_review.transition(ra,'uncertain','failed',p_absence_confirmed=>true); raise exception 'stale transition accepted'; exception when invalid_parameter_value then null; end;
 perform investlab_evidence_storage_private_review.reserve(rb,b);
 perform investlab_evidence_storage_private_review.transition(rb,'reserved','uploading');
 begin perform investlab_evidence_storage_private_review.transition(rb,'uploading','quarantined'); raise exception 'missing digest accepted'; exception when invalid_parameter_value then null; end;
 perform investlab_evidence_storage_private_review.transition(rb,'uploading','quarantined',true,true);
 begin perform investlab_evidence_storage_private_review.transition(rb,'quarantined','verified',true,true,true,false); raise exception 'missing format verification accepted'; exception when invalid_parameter_value then null; end;
 perform investlab_evidence_storage_private_review.transition(rb,'quarantined','verified',true,true,true,true);
 if (select allocated_bytes from investlab_evidence_storage_private_review.quota where singleton)<>100 then raise exception 'verified quota incorrect'; end if;
end $$;
set role authenticated;
do $$ begin
 begin perform 1 from investlab_evidence_storage_private_review.quota; raise exception 'quota exposed'; exception when insufficient_privilege then null; end;
 begin perform investlab_evidence_storage_private_review.reserve(gen_random_uuid(),gen_random_uuid()); raise exception 'client reserve exposed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from investlab_evidence_storage_private_review.reservations; raise exception 'anonymous inventory exposed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
\echo 'PASS: isolated V2 atomic research, search, lineage and RLS'
