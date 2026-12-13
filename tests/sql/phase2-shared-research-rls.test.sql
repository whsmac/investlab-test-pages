\set ON_ERROR_STOP on
-- Disposable PostgreSQL ONLY. This is not a Supabase migration or live DB test.
begin;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema investlab_members_private;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
-- Fixture helper only. The production helper remains untouched.
create function investlab_members_private.active_member_session() returns boolean
 language sql stable as $$
 select coalesce(current_setting('fixture.active_member',true)='true',false)
$$;
grant usage on schema public,auth to anon,authenticated;
grant usage on schema investlab_members_private to authenticated;
revoke all on function investlab_members_private.active_member_session() from public;
grant execute on function investlab_members_private.active_member_session() to authenticated;
\ir ../../docs/phase2-sql-review/shared-research-text-rls.sql

-- Existing private record behavior represented by an isolated synthetic table.
create table public.fixture_private_ledger(user_id uuid not null, body text not null);
alter table public.fixture_private_ledger enable row level security;
grant select on public.fixture_private_ledger to authenticated;
create policy fixture_private_owner on public.fixture_private_ledger for select to authenticated
 using (user_id = (select auth.uid()) and (select investlab_members_private.active_member_session()));
insert into public.fixture_private_ledger values ('00000000-0000-0000-0000-000000000001','synthetic-private-A');

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select set_config('fixture.active_member','true',false);
insert into public.investlab_shared_research_entries(body,source_module) values ('synthetic research A','08');
do $$ begin
 if (select count(*) from public.investlab_shared_research_entries) <> 1 then raise exception 'A cannot read own shared entry'; end if;
 if (select count(*) from public.fixture_private_ledger) <> 1 then raise exception 'A cannot read private fixture'; end if;
 if (select author_id from public.investlab_shared_research_entries where body='synthetic research A') <> auth.uid() then raise exception 'server identity mismatch'; end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ begin
 if (select count(*) from public.investlab_shared_research_entries) <> 1 then raise exception 'B cannot read A shared'; end if;
 if (select count(*) from public.fixture_private_ledger) <> 0 then raise exception 'B can read A private fixture'; end if;
 begin
  update public.investlab_shared_research_entries set body='overwrite';
  raise exception 'B update unexpectedly allowed';
 exception when insufficient_privilege then null; end;
 begin
  delete from public.investlab_shared_research_entries;
  raise exception 'B delete unexpectedly allowed';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.investlab_shared_research_entries(author_id,body) values ('00000000-0000-0000-0000-000000000001','forgery');
  raise exception 'forged author unexpectedly allowed';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.investlab_shared_research_entries(body,created_at) values ('forgery','2000-01-01');
  raise exception 'forged timestamp unexpectedly allowed';
 exception when insufficient_privilege then null; end;
end $$;

-- A separate feedback and derived copy, linked back to the source.
insert into public.investlab_shared_research_entries(entry_kind,body) values ('feedback','synthetic feedback B');
insert into public.investlab_shared_research_entries(entry_kind,body) values ('derived','synthetic derived B');
insert into public.investlab_shared_research_links(entry_id,source_entry_id)
 select b.id,a.id from public.investlab_shared_research_entries b cross join public.investlab_shared_research_entries a
 where b.body in ('synthetic feedback B','synthetic derived B') and a.body='synthetic research A';
do $$ begin
 if (select count(*) from public.investlab_shared_research_entries) <> 3 then raise exception 'shared entries count'; end if;
 if (select count(*) from public.investlab_shared_research_links) <> 2 then raise exception 'lineage count'; end if;
 begin
  insert into public.investlab_shared_research_links(entry_id,source_entry_id)
   select a.id,b.id from public.investlab_shared_research_entries a cross join public.investlab_shared_research_entries b
   where a.body='synthetic research A' and b.body='synthetic feedback B';
  raise exception 'B wrote link to A original';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.investlab_shared_research_links(entry_id,source_entry_id)
   select a.id,b.id from public.investlab_shared_research_entries a cross join public.investlab_shared_research_entries b
   where a.body='synthetic feedback B' and b.body='synthetic derived B';
  raise exception 'forward link unexpectedly allowed';
 exception when insufficient_privilege then null; end;
end $$;

-- A can see B's contributions, cannot edit own original either.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ begin
 if (select count(*) from public.investlab_shared_research_entries) <> 3 then raise exception 'A cannot read B contributions'; end if;
 if not exists(select 1 from public.investlab_shared_research_entries where body='synthetic research A') then raise exception 'original missing'; end if;
 begin
  update public.investlab_shared_research_entries set body='changed' where author_id=auth.uid();
  raise exception 'own original mutated';
 exception when insufficient_privilege then null; end;
end $$;

-- Inactive registered session, unauthenticated session, anon role.
select set_config('fixture.active_member','false',false);
do $$ begin
 if exists(select 1 from public.investlab_shared_research_entries) then raise exception 'inactive can read'; end if;
 if exists(select 1 from public.investlab_shared_research_links) then raise exception 'inactive can read links'; end if;
 begin
  insert into public.investlab_shared_research_entries(body) values ('inactive write');
  raise exception 'inactive write allowed';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','',false);
select set_config('fixture.active_member','true',false);
do $$ begin
 if exists(select 1 from public.investlab_shared_research_entries) then raise exception 'missing uid can read'; end if;
 begin
  insert into public.investlab_shared_research_entries(body) values ('missing uid write');
  raise exception 'missing uid write allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin
  perform 1 from public.investlab_shared_research_entries;
  raise exception 'anon read allowed';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.investlab_shared_research_entries(body) values ('anon write');
  raise exception 'anon write allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
\echo 'PASS: isolated shared text RLS and lineage, synthetic roles only'
