\set ON_ERROR_STOP on
begin;
select set_config('test.payload',$payload${"format":"INVESTLAB_RESEARCH_LIBRARY_V1","notes":[{"format":"INVESTLAB_RESEARCH_NOTE_V1","reviewed_by_user":true,"narrative_verified":false,"eligible_for_risk_signal":false,"claims":[{"id":"note-1","issuer":"GOOGL","asserted_kind":"reported_actual","status":"numeric_match","reference":{"accession":"0001652044-26-000084","source_url":"https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm","metric":"cash_investment","period_start":"2025-01-01","period_end":"2025-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":63596},"reviewed_by_user":true,"narrative_verified":false,"eligible_for_risk_signal":false}],"actual_alerts_enabled":false,"database_writes":0,"portfolio_writes":0}],"actual_alerts_enabled":false,"database_writes":0,"portfolio_writes":0}$payload$,true);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","is_anonymous":false}',true);
insert into public.investlab_research_snapshots_v1(slot,payload) values(1,current_setting('test.payload')::jsonb);
do $$ begin
 if (select count(*) from public.investlab_research_snapshots_v1)<>1 then raise exception 'own insert/read failed'; end if;
 begin
   insert into public.investlab_research_snapshots_v1(user_id,slot,payload) values('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',2,current_setting('test.payload')::jsonb);
   raise exception 'forged ownership accepted';
 exception when insufficient_privilege then null; end;
 begin
   update public.investlab_research_snapshots_v1 set payload=current_setting('test.payload')::jsonb;
   raise exception 'update accepted';
 exception when insufficient_privilege then null; end;
 begin
   insert into public.investlab_research_snapshots_v1(slot,payload) values(1,current_setting('test.payload')::jsonb);
   raise exception 'duplicate slot accepted';
 exception when unique_violation then null; end;
 begin
   insert into public.investlab_research_snapshots_v1(slot,payload) values(11,current_setting('test.payload')::jsonb);
   raise exception 'quota slot accepted';
 exception when check_violation then null; end;
 begin
   insert into public.investlab_research_snapshots_v1(slot,payload) values(2,jsonb_set(current_setting('test.payload')::jsonb,'{notes,0,claims,0,claim}','"private text"'));
   raise exception 'raw claim accepted';
 exception when check_violation then null; end;
 begin
   insert into public.investlab_research_snapshots_v1(slot,payload) values(2,jsonb_set(current_setting('test.payload')::jsonb,'{notes,0,claims,0,reference,reviewed_value}','999'));
   raise exception 'forged reference accepted';
 exception when check_violation then null; end;
 begin
   insert into public.investlab_research_snapshots_v1(slot,payload) values(2,jsonb_set(current_setting('test.payload')::jsonb,'{notes,0,claims,0,eligible_for_risk_signal}','true'));
   raise exception 'risk flag accepted';
 exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","is_anonymous":false}',true);
do $$ declare affected integer; begin
 if (select count(*) from public.investlab_research_snapshots_v1)<>0 then raise exception 'cross-user read'; end if;
 delete from public.investlab_research_snapshots_v1 where user_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'cross-user delete'; end if;
 begin
   update public.investlab_research_snapshots_v1 set slot=2 where user_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
   raise exception 'cross-user update allowed';
 exception when insufficient_privilege then null; end;
end $$;
insert into public.investlab_research_snapshots_v1(slot,payload) values(1,current_setting('test.payload')::jsonb);
do $$ begin if (select count(*) from public.investlab_research_snapshots_v1)<>1 then raise exception 'B isolation failed'; end if; end $$;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","is_anonymous":true}',true);
do $$ declare affected integer; begin
 if (select count(*) from public.investlab_research_snapshots_v1)<>0 then raise exception 'anonymous authenticated read'; end if;
 delete from public.investlab_research_snapshots_v1;
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'anonymous authenticated delete'; end if;
 begin
   insert into public.investlab_research_snapshots_v1(slot,payload) values(2,current_setting('test.payload')::jsonb);
   raise exception 'anonymous authenticated insert';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}',true);
do $$ begin if (select count(*) from public.investlab_research_snapshots_v1)<>0 then raise exception 'missing anonymous claim allowed'; end if; end $$;
reset role;
set local role anon;
do $$ begin
 begin perform count(*) from public.investlab_research_snapshots_v1;raise exception 'anon read allowed';exception when insufficient_privilege then null;end;
 begin insert into public.investlab_research_snapshots_v1(slot,payload) values(2,current_setting('test.payload')::jsonb);raise exception 'anon write allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","is_anonymous":false}',true);
do $$ declare affected integer; begin
 if (select count(*) from public.investlab_research_snapshots_v1)<>1 then raise exception 'A record changed';end if;
 delete from public.investlab_research_snapshots_v1 where slot=1;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception 'own delete failed';end if;
end $$;
reset role;
delete from auth.users where id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
do $$ begin if (select count(*) from public.investlab_research_snapshots_v1)<>0 then raise exception 'account deletion cascade failed';end if;end $$;
rollback;
select 'RLS and payload checks passed; synthetic data rolled back' as result;
