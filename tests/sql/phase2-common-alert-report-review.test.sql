\set ON_ERROR_STOP on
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
\ir ../../docs/phase2-sql-review/daily-alert-receipt-rls.sql
\ir ../../docs/phase2-sql-review/common-alert-report-review.sql
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
select set_config('fixture.active_member','true',false);
do $$ declare d date:=(statement_timestamp() at time zone 'Asia/Seoul')::date; begin
 if (public.investlab_claim_daily_alert_review(auth.uid(),d)->>'claimed')::boolean then raise exception 'empty claim'; end if;
 begin insert into public.investlab_daily_alert_receipts(claim_marker) values(true); raise exception 'direct empty claim'; exception when insufficient_privilege then null; end;
 insert into public.investlab_weekly_preferences_review(opted_in) values(true);
end $$;
reset role;
insert into public.investlab_notice_versions_review(id,version,priority,status,title,body,module)
 values('10000000-0000-0000-0000-000000000001',1,'important','active','fixture','fixture','08');
insert into public.investlab_report_versions_review(id,version,kind,period_start,period_end,title,body)
 values('20000000-0000-0000-0000-000000000001',1,'daily','2024-01-01','2024-01-01','fixture','v1');
insert into public.investlab_report_versions_review(id,version,kind,period_start,period_end,title,body)
 values('20000000-0000-0000-0000-000000000001',2,'daily','2024-01-01','2024-01-01','fixture','v2');
set role authenticated;
do $$ declare d date:=(statement_timestamp() at time zone 'Asia/Seoul')::date; s jsonb; begin
 if not (public.investlab_claim_daily_alert_review(auth.uid(),d)->>'claimed')::boolean then raise exception 'first claim missing'; end if;
 if (public.investlab_claim_daily_alert_review(auth.uid(),d)->>'claimed')::boolean then raise exception 'duplicate claim'; end if;
 if not public.investlab_notice_ack_review(auth.uid(),d) then raise exception 'ack missing'; end if;
 s:=public.investlab_notice_snapshot_review(auth.uid());
 if s->'receipt'->>'state'<>'acknowledged' or jsonb_array_length(s->'readVersions')<>0 then raise exception 'ack/read conflated'; end if;
 perform public.investlab_notice_read_review(auth.uid(),'10000000-0000-0000-0000-000000000001',1);
 perform public.investlab_notice_read_review(auth.uid(),'10000000-0000-0000-0000-000000000001',1);
 if (select count(*) from public.investlab_notice_reads_review)<>1 then raise exception 'duplicate read'; end if;
 if (select count(*) from public.investlab_report_versions_review)<>2 then raise exception 'report history missing'; end if;
 if jsonb_array_length(public.investlab_report_search_review(auth.uid(),'daily','2024-01-01','2024-01-01','v2',20)->'reports')<>1 then raise exception 'report filter'; end if;
 if jsonb_array_length(public.investlab_report_search_review(auth.uid(),null,null,null,'%',20)->'reports')<>0 then raise exception 'wildcard'; end if;
 if jsonb_array_length(public.investlab_report_search_review(auth.uid(),p_limit=>1)->'reports')<>1 then raise exception 'report limit'; end if;
 if not (public.investlab_weekly_preference_review(auth.uid())->>'optedIn')::boolean then raise exception 'A preference'; end if;
 begin perform public.investlab_report_search_review('00000000-0000-0000-0000-000000000002'); raise exception 'wrong report user'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_weekly_preference_review('00000000-0000-0000-0000-000000000002',true); raise exception 'wrong preference user'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_report_search_review(auth.uid(),p_limit=>51); raise exception 'unbounded'; exception when invalid_parameter_value then null; end;
 begin update public.investlab_report_versions_review set body='overwrite'; raise exception 'report overwrite'; exception when insufficient_privilege then null; end;
 begin update public.investlab_notice_versions_review set status='resolved'; raise exception 'notice forgery'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_notice_snapshot_review('00000000-0000-0000-0000-000000000002'); raise exception 'wrong user'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_claim_daily_alert_review(auth.uid(),d-1); raise exception 'wrong day'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
insert into public.investlab_notice_versions_review(id,version,priority,status,title,body,module)
 values('10000000-0000-0000-0000-000000000001',2,'important','active','fixture changed','fixture','08');
set role authenticated;
do $$ declare d date:=(statement_timestamp() at time zone 'Asia/Seoul')::date; s jsonb; begin
 s:=public.investlab_notice_snapshot_review(auth.uid());
 if (s->'notices'->0->>'version')::int<>2 or jsonb_array_length(s->'readVersions')<>0 then raise exception 'latest version/read mismatch'; end if;
 if (public.investlab_claim_daily_alert_review(auth.uid(),d)->>'claimed')::boolean then raise exception 'same day repeat'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ declare d date:=(statement_timestamp() at time zone 'Asia/Seoul')::date; begin
 if exists(select 1 from public.investlab_notice_reads_review) or exists(select 1 from public.investlab_weekly_preferences_review) or exists(select 1 from public.investlab_daily_alert_receipts) then raise exception 'A private state leaked'; end if;
 if (select count(*) from public.investlab_report_versions_review)<>2 then raise exception 'shared report denied'; end if;
 if not (public.investlab_claim_daily_alert_review(auth.uid(),d)->>'claimed')::boolean then raise exception 'B first claim denied'; end if;
 update public.investlab_weekly_preferences_review set opted_in=false;
 if found then raise exception 'B modified A preference'; end if;
 if (public.investlab_weekly_preference_review(auth.uid())->>'optedIn')::boolean then raise exception 'B default opt in'; end if;
 if not (public.investlab_weekly_preference_review(auth.uid(),true)->>'optedIn')::boolean then raise exception 'B opt in'; end if;
 if (public.investlab_weekly_preference_review(auth.uid(),false)->>'optedIn')::boolean then raise exception 'B opt out'; end if;
end $$;
select set_config('fixture.active_member','false',false);
do $$ begin
 if exists(select 1 from public.investlab_notice_versions_review) or exists(select 1 from public.investlab_report_versions_review) then raise exception 'inactive shared read'; end if;
 begin perform public.investlab_notice_snapshot_review(auth.uid()); raise exception 'inactive snapshot'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_report_search_review(auth.uid()); raise exception 'inactive reports'; exception when insufficient_privilege then null; end;
 begin perform public.investlab_weekly_preference_review(auth.uid(),true); raise exception 'inactive preference'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform public.investlab_notice_snapshot_review(null); raise exception 'anon snapshot'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.investlab_report_versions_review; raise exception 'anon report'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
\echo 'PASS: isolated shared report history, notice version, member gate and private receipts'
