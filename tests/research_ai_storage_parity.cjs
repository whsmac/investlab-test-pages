// Only synthetic/curated public fixture values, pipe SQL into disposable CI DB.
const core=require("../assets/research-ai-core.js"),lib=require("../assets/research-ai-library.js");require("../assets/research-ai-data.js");const data=globalThis.INVESTLAB_RESEARCH_DATA;
const p=structuredClone(data.sample);p.format=core.V2;p.claims[0].numeric.period_start="2026-01-01";
const rows=core.preview(JSON.stringify(p),data.facts);
const raw=lib.merge(lib.empty(),[core.notes(rows,rows.map(x=>x.id),true)],data.facts).library;
const safe=lib.storageSummary(raw,data.facts).payload;
const sql=x=>"$fixture$"+JSON.stringify(x)+"$fixture$::jsonb";
console.log(`\\set ON_ERROR_STOP on
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","is_anonymous":false}',true);
do $$ begin
 if not public.investlab_research_payload_valid_v1(${sql(safe)}) then raise exception 'JS summary rejected'; end if;
 if public.investlab_research_payload_valid_v1(${sql(raw)}) then raise exception 'raw accepted'; end if;
end $$;
insert into public.investlab_research_snapshots_v1(slot,payload) values(1,${sql(safe)});
do $$ begin
 if (select payload from public.investlab_research_snapshots_v1 where slot=1) is distinct from ${sql(safe)} then raise exception 'roundtrip mismatch'; end if;
end $$;
rollback;
select 'Browser-generated summary accepted; raw rejected; database roundtrip identical' as result;`);
