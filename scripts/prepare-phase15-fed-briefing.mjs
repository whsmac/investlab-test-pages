// Same singleton private research storage + exact readback. No network, no credential, no overwrite.
import {createHash} from 'node:crypto';
import {validBoardBrief,briefIdentity,BOARD_RIGHTS} from '../src/market/phase15-fed-briefing.mjs';
import {FED_BRIEF_RECEIPTS} from '../src/market/phase15-fed-briefing-receipts.mjs';
import {SEP_REUSE} from '../src/market/phase15-sep-reuse.mjs';
const check=x=>{if(!x)throw Error('Board brief storage blocked');};
const json=x=>"convert_from(decode('"+Buffer.from(JSON.stringify(x)).toString('base64')+"','base64'),'UTF8')::jsonb";
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const token="encode(sha256(convert_to(o.user_id::text,'UTF8')),'hex')";
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function briefHistorySQL(p){
 check(validBoardBrief(p));return briefSourceHistorySQL({sourceUrl:p.sourceUrl,releaseUrl:p.releaseUrl});
}
export function briefSourceHistorySQL({sourceUrl,releaseUrl=sourceUrl}){
 // Look for ANY matching official source (including old storage outside this receipt format).
 const official=/^https:\/\/www\.federalreserve\.gov\/(?:newsevents\/(?:pressreleases\/monetary\d{8}[a-z]|speech\/[a-z]+\d{8}[a-z])|monetarypolicy\/fomcminutes\d{8})\.htm$/;
 const url=sourceUrl,release=releaseUrl;check(official.test(url)&&official.test(release));
 const sepAliases=[SEP_REUSE.sourceUrl,SEP_REUSE.pdfUrl,SEP_REUSE.releaseUrl];
 const aliases=[...new Set([url,release,...([url,release].some(x=>sepAliases.includes(x))?sepAliases:[])])];
 // Exact JSON string tokens, including nested source references. Conservative hold for any matching reference.
 // Never interpret absence of an alias as proof other equivalent copies do not exist.
 const matching=aliases.map(x=>`strpos(d.payload::text,to_jsonb('${x}'::text)::text)>0`).join(' or ');
 return `with owner as (select user_id,${token} token from public.investlab_phase2_pilot_owner o where (select count(*) from public.investlab_phase2_pilot_owner)=1),
 protected as (select (select relrowsecurity and relforcerowsecurity from pg_class where oid='public.investlab_phase2_documents'::regclass) and not has_table_privilege('anon','public.investlab_phase2_documents','SELECT') and not has_table_privilege('anon','public.investlab_phase2_documents','INSERT') ok),
 docs as (select d.document_key,d.revision,encode(sha256(convert_to(d.payload::text,'UTF8')),'hex') digest from public.investlab_phase2_documents d join owner using(user_id) where d.module='research_reference' and (${matching})),
 inv as (select coalesce(jsonb_agg(jsonb_build_array(document_key,revision,digest) order by document_key),'[]'::jsonb) keys from docs)
 select (select token from owner) owner_token,(select ok from protected) protected,keys,'${url}' source_url from inv`;
}
export function prepareBoardBrief(p,h){
 check(validBoardBrief(p)&&Date.parse(p.collectedAt)<=Date.now()&&h?.protected===true&&hex(h.owner_token)&&h.source_url===p.sourceUrl&&Array.isArray(h.keys));
 // Existing matching source must be reused/reconciled, not re-summarized into another stored object.
 if(h.keys.length)return {status:'existing-source-hold'};
 check(!FED_BRIEF_RECEIPTS.some(k=>k.url===p.sourceUrl||k.releaseUrl===p.releaseUrl));
 const version=hash(briefIdentity(p)),key='phase15_fed_brief_'+p.asOf.replaceAll('-','')+'_'+version.slice(0,16),payload={...p,version,rightsUrl:BOARD_RIGHTS};
 const receipt={key,url:p.sourceUrl,releaseUrl:p.releaseUrl,publishedAt:p.publishedAt,collectedAt:p.collectedAt,version,category:p.category};
 const prior=briefHistorySQL(p);
 return {status:'new-content',receipt,insertSQL:`begin isolation level serializable; with h as (${prior}),saved as (insert into public.investlab_phase2_documents(user_id,module,document_key,revision,payload) select o.user_id,'research_reference','${key}',1,${json(payload)} from public.investlab_phase2_pilot_owner o cross join h where h.protected and h.owner_token='${h.owner_token}' and ${token}=h.owner_token and h.keys='[]'::jsonb on conflict do nothing returning 1) select count(*) inserted from saved; commit;`,verifySQL:`select count(*) exact_matches from public.investlab_phase2_documents d join public.investlab_phase2_pilot_owner o using(user_id) where (select count(*) from public.investlab_phase2_pilot_owner)=1 and ${token}='${h.owner_token}' and d.module='research_reference' and d.document_key='${key}' and d.revision=1 and d.payload=${json(payload)};`};
}
