-- REVIEW ONLY. Run exclusively in disposable PostgreSQL test DB until approved.
-- No changes to existing ledger, auth configuration, or default privileges.
begin;
create function public.investlab_research_payload_valid_v1(p jsonb)
returns boolean language plpgsql immutable security invoker
set search_path = pg_catalog
as $fn$
declare n jsonb; c jsonb; i integer; total integer:=0;
  refs constant jsonb := $refs$[{"issuer":"GOOGL","reference":{"accession":"0001652044-26-000084","source_url":"https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm","metric":"cash_investment","period_start":"2025-01-01","period_end":"2025-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":63596}},{"issuer":"GOOGL","reference":{"accession":"0001652044-26-000084","source_url":"https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm","metric":"operating_cashflow","period_start":"2025-01-01","period_end":"2025-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":112311}},{"issuer":"GOOGL","reference":{"accession":"0001652044-26-000084","source_url":"https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm","metric":"cash_investment","period_start":"2026-01-01","period_end":"2026-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":131953}},{"issuer":"GOOGL","reference":{"accession":"0001652044-26-000084","source_url":"https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm","metric":"operating_cashflow","period_start":"2026-01-01","period_end":"2026-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":127149}},{"issuer":"AMZN","reference":{"accession":"0001018724-26-000040","source_url":"https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm","metric":"cash_investment","period_start":"2025-01-01","period_end":"2025-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":92297}},{"issuer":"AMZN","reference":{"accession":"0001018724-26-000040","source_url":"https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm","metric":"operating_cashflow","period_start":"2025-01-01","period_end":"2025-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":85055}},{"issuer":"AMZN","reference":{"accession":"0001018724-26-000040","source_url":"https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm","metric":"cash_investment","period_start":"2026-01-01","period_end":"2026-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":175670}},{"issuer":"AMZN","reference":{"accession":"0001018724-26-000040","source_url":"https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm","metric":"operating_cashflow","period_start":"2026-01-01","period_end":"2026-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":113841}},{"issuer":"META","reference":{"accession":"0001628280-26-066773","source_url":"https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm","metric":"cash_investment","period_start":"2025-01-01","period_end":"2025-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":48308}},{"issuer":"META","reference":{"accession":"0001628280-26-066773","source_url":"https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm","metric":"operating_cashflow","period_start":"2025-01-01","period_end":"2025-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":79586}},{"issuer":"META","reference":{"accession":"0001628280-26-066773","source_url":"https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm","metric":"cash_investment","period_start":"2026-01-01","period_end":"2026-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":83055}},{"issuer":"META","reference":{"accession":"0001628280-26-066773","source_url":"https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm","metric":"operating_cashflow","period_start":"2026-01-01","period_end":"2026-09-30","unit":"USD_millions","scope":"cash_ppe","reviewed_value":96873}},{"issuer":"CRWV","reference":{"accession":"0001769628-26-000465","source_url":"https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm","metric":"cash_investment","period_start":"2025-01-01","period_end":"2025-09-30","unit":"USD_millions","scope":"cash_ppe_including_internal_software","reviewed_value":6249}},{"issuer":"CRWV","reference":{"accession":"0001769628-26-000465","source_url":"https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm","metric":"operating_cashflow","period_start":"2025-01-01","period_end":"2025-09-30","unit":"USD_millions","scope":"cash_ppe_including_internal_software","reviewed_value":1499}},{"issuer":"CRWV","reference":{"accession":"0001769628-26-000465","source_url":"https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm","metric":"cash_investment","period_start":"2026-01-01","period_end":"2026-09-30","unit":"USD_millions","scope":"cash_ppe_including_internal_software","reviewed_value":23558}},{"issuer":"CRWV","reference":{"accession":"0001769628-26-000465","source_url":"https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm","metric":"operating_cashflow","period_start":"2026-01-01","period_end":"2026-09-30","unit":"USD_millions","scope":"cash_ppe_including_internal_software","reviewed_value":5638}}]$refs$::jsonb;
begin
  if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>65536 then return false; end if;
  if (p - array['format','notes','actual_alerts_enabled','database_writes','portfolio_writes']) <> '{}'::jsonb
     or not (p ?& array['format','notes','actual_alerts_enabled','database_writes','portfolio_writes'])
     or p->>'format' is distinct from 'INVESTLAB_RESEARCH_LIBRARY_V1'
     or p->'actual_alerts_enabled' is distinct from 'false'::jsonb
     or p->'database_writes' is distinct from '0'::jsonb
     or p->'portfolio_writes' is distinct from '0'::jsonb
     or jsonb_typeof(p->'notes') is distinct from 'array' then return false; end if;
  if jsonb_array_length(p->'notes') not between 1 and 30 then return false; end if;
  for n in select value from jsonb_array_elements(p->'notes') loop
    if jsonb_typeof(n) is distinct from 'object' then return false; end if;
    if (n - array['format','reviewed_by_user','narrative_verified','eligible_for_risk_signal','claims','actual_alerts_enabled','database_writes','portfolio_writes']) <> '{}'::jsonb
       or not (n ?& array['format','reviewed_by_user','narrative_verified','eligible_for_risk_signal','claims','actual_alerts_enabled','database_writes','portfolio_writes'])
       or n->>'format' is distinct from 'INVESTLAB_RESEARCH_NOTE_V1'
       or n->'reviewed_by_user' is distinct from 'true'::jsonb
       or n->'narrative_verified' is distinct from 'false'::jsonb
       or n->'eligible_for_risk_signal' is distinct from 'false'::jsonb
       or n->'actual_alerts_enabled' is distinct from 'false'::jsonb
       or n->'database_writes' is distinct from '0'::jsonb
       or n->'portfolio_writes' is distinct from '0'::jsonb
       or jsonb_typeof(n->'claims') is distinct from 'array' then return false; end if;
    if jsonb_array_length(n->'claims') not between 1 and 30 then return false; end if;
    i:=0;
    for c in select value from jsonb_array_elements(n->'claims') loop
      i:=i+1; total:=total+1;
      if total>300 or jsonb_typeof(c) is distinct from 'object' then return false; end if;
      if (c - array['id','issuer','asserted_kind','status','reference','reviewed_by_user','narrative_verified','eligible_for_risk_signal']) <> '{}'::jsonb
         or not (c ?& array['id','issuer','asserted_kind','status','reference','reviewed_by_user','narrative_verified','eligible_for_risk_signal'])
         or c->>'id' is distinct from 'note-'||i::text
         or (c->'issuer' <> 'null'::jsonb and coalesce(c->>'issuer','') not in ('GOOGL','AMZN','META','CRWV'))
         or coalesce(c->>'asserted_kind','') not in ('reported_actual','official_guidance','confirmed_event','risk_disclosure','external_estimate','unverified_claim')
         or coalesce(c->>'status','') not in ('numeric_match','numeric_mismatch','needs_review','legacy_period_unconfirmed')
         or c->'reviewed_by_user' is distinct from 'true'::jsonb
         or c->'narrative_verified' is distinct from 'false'::jsonb
         or c->'eligible_for_risk_signal' is distinct from 'false'::jsonb then return false; end if;
      if c->'reference' <> 'null'::jsonb and not exists (
        select 1 from jsonb_array_elements(refs) r where r->'issuer'=c->'issuer' and r->'reference'=c->'reference'
      ) then return false; end if;
      if c->>'status' in ('numeric_match','numeric_mismatch','legacy_period_unconfirmed') and
         (c->'reference'='null'::jsonb or c->>'asserted_kind'<>'reported_actual') then return false; end if;
    end loop;
  end loop;
  return true;
end;
$fn$;
revoke all on function public.investlab_research_payload_valid_v1(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.investlab_research_payload_valid_v1(jsonb) to authenticated;

create table public.investlab_research_snapshots_v1 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slot smallint not null check (slot between 1 and 10),
  created_at timestamptz not null default now(),
  payload jsonb not null check (public.investlab_research_payload_valid_v1(payload)),
  primary key(user_id,slot)
);
alter table public.investlab_research_snapshots_v1 enable row level security;
alter table public.investlab_research_snapshots_v1 force row level security;
revoke all on public.investlab_research_snapshots_v1 from public, anon, authenticated, service_role;
grant select,delete on public.investlab_research_snapshots_v1 to authenticated;
grant insert(slot,payload) on public.investlab_research_snapshots_v1 to authenticated;
create policy research_own_select on public.investlab_research_snapshots_v1 for select to authenticated
 using ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false');
create policy research_own_insert on public.investlab_research_snapshots_v1 for insert to authenticated
 with check ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false');
create policy research_own_delete on public.investlab_research_snapshots_v1 for delete to authenticated
 using ((select auth.uid())=user_id and (select auth.jwt()->>'is_anonymous')='false');
-- No UPDATE policy or grant. A slot must be explicitly deleted before reuse.
commit;
