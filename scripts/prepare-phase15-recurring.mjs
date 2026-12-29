import {fngSource,fngSourceLimit} from '../src/market/phase15-fng-policy.mjs';
import {scheduledIntakeMode} from './phase15-source-gate.mjs';
import {h41SelectedRows} from '../src/market/phase15-h41-release.mjs';
import {h41KnownScheduleAllows} from '../src/market/phase15-h41-calendar.mjs';
import {BOK_MEMORY_GROUP,BOK_MEMORY_SOURCE,BOK_MEMORY_RIGHTS,BOK_MEMORY_PROVIDER,BOK_MEMORY_TABLE,BOK_MEMORY_SERIES,BOK_MEMORY_FIELDS,BOK_MEMORY_ALTERNATIVE,BOK_MEMORY_NOTICE,validBokMemoryRow,bokMonthOrdinal} from '../src/market/phase15-bok-memory-policy.mjs';
import {Z1_FLOWS,Z1_FLOW_UNIT,validZ1FlowRow} from '../src/market/phase15-z1-flow-policy.mjs';
import {Z1_MARGIN_GROUP,Z1_MARGIN_SOURCE,Z1_MARGIN_NOTICE,Z1_MARGIN_TABLE,quarterOrdinal,validZ1MarginRow} from '../src/market/phase15-z1-margin-policy.mjs';
import {IRATES_CDX_SOURCE,IRATES_CDX_FIELDS,IRATES_CDX_KEYS,validIratesCdxRow,IRATES_CDX_ARCHIVE_NOTICE,IRATES_CDX_ARCHIVE_BASIS} from '../src/market/phase15-irates-cdx-policy.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
import {curatedReport,validCuratedRow,CURATED_APPROVAL,CURATED_REPORT_FOLLOWUPS} from '../src/market/phase15-curated-report-policy.mjs';
import {NDX_PE_GROUP,NDX_PE_PROVIDER,NDX_PE_RIGHTS,NDX_PE_NOTICE,NDX_PE_CANONICAL,ndxPeSource,validNdxPeRow} from '../src/market/phase15-dollarliquidity-ndx-policy.mjs';
// One canonical, guarded append-only plan generator. No network/credentials.
// Inputs are private and must never be committed. Source checks occur before this execution.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {OFFICIAL_RECURRING,RECURRING_APPROVAL,assertRecurringRoute,collectionPlan} from '../src/market/phase15-recurring-policy.mjs';
import {OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {BTC_GROUP,BTC_PROVIDER,BTC_RIGHTS,BTC_NOTICE,btcSourceWindow,validBtcRow} from '../src/market/phase15-coinmetrics-policy.mjs';
import {REPO_GROUP,REPO_SOURCE,REPO_RIGHTS,repoNotice,REPO_FIELDS,repoSourceWindow,validRepoRow} from '../src/market/phase15-nyfed-repo-policy.mjs';
import {SOFR_SOURCE,SOFR_RIGHTS,SOFR_NOTICE,sofrSourceWindow,validSofrRow} from '../src/market/phase15-nyfed-sofr-policy.mjs';
import {validRecurringUtc,recurringReleaseIdentity} from '../src/market/phase15-recurring-status.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
const check=x=>{if(!x)throw Error('Phase15 recurring validation blocked');};
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const dec=x=>typeof x==='string'&&/^-?\d+(\.\d+)?$/.test(x)&&Number.isFinite(+x);
const json=x=>"convert_from(decode('"+Buffer.from(JSON.stringify(x)).toString('base64')+"','base64'),'UTF8')::jsonb";
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>i>0&&dec(v)&&dec(b[i])?Number(v)===Number(b[i]):JSON.stringify(v)===JSON.stringify(b[i]));
const canon=r=>r.map(v=>Array.isArray(v)?v.map(n=>({code:n.code,text:n.text})):v);
export const BLS_NOTICE='BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.';
// A candidate stays private until an independent readback. It can extend
// the fixed definition, never create a new series or replace an existing date.
function editionsFor(id,coordinate,followup){
 if(followup===undefined)return CURATED_REPORT_FOLLOWUPS;
 check(followup?.reviewMode==='tracker-public-report'&&followup.id===id&&followup.observation===coordinate);
 const base=curatedReport(id);
 check(base&&coordinate>base.observation&&followup.notice===base.notice);
 const result=[...CURATED_REPORT_FOLLOWUPS,followup];
 check(curatedReport(id,coordinate,result));
 return result;
}
function spec(id,variant,coordinate=null,followup){
 const editions=editionsFor(id,coordinate,followup);
 const baseline=curatedReport(id),cdxHistory=!!(Object.hasOwn(IRATES_CDX_KEYS,id)&&baseline&&validDay(coordinate)&&coordinate<baseline.observation);
 if(cdxHistory){check(variant==='primary'&&collectionPlan(id).state==='hold'&&baseline.reviewMode==='explicit-series-license');return {report:baseline,cdxHistory:true,route:'curated-public-report',series:baseline.series,provider:baseline.provider,rights:baseline.rights,unit:baseline.unit,alternative:baseline.alternativeDefinition,frequency:'daily',fields:IRATES_CDX_FIELDS,bootstrap:true};}
 const report=curatedReport(id,coordinate,editions);if(curatedReport(id)){check(report&&variant==='primary'&&collectionPlan(id).state==='hold'&&byId.get(id)&&byId.get(id).kind!=='multi'&&(byId.get(id).kind!=='flow'||report.flowBasis)&&!['vix','vxn'].includes(id));return {report,route:'curated-public-report',series:report.series,provider:report.provider,rights:report.rights,unit:report.unit,alternative:report.alternativeDefinition||null,frequency:'irregular',fields:['observationDate','rawValue'],bootstrap:true};}
 const route=OFFICIAL_RECURRING[id];check(route&&Object.hasOwn(route.series,variant));assertRecurringRoute(id,route.group);
 const bls=['cpi','ppi'].includes(route.group),bea=route.group==='pce',bok=route.group===BOK_MEMORY_GROUP,monthly=bls||bea||bok,treasury=route.group==='treasury',policy=route.group==='fomc',fng=route.group==='crypto-fng',sofr=route.group==='nyfed-sofr',repo=route.group===REPO_GROUP,btc=route.group===BTC_GROUP,ndx=route.group===NDX_PE_GROUP,z1=route.group===Z1_MARGIN_GROUP,z1Flow=Object.hasOwn(Z1_FLOWS,id);
 return {route:route.group,series:route.series[variant],bls,bea,monthly,treasury,policy,fng,sofr,repo,btc,ndx,z1,z1Flow,bok,bootstrap:route.bootstrap===true,alternative:route.alternative||null,
 provider:bok?BOK_MEMORY_PROVIDER:ndx?NDX_PE_PROVIDER:btc?BTC_PROVIDER:repo?REPO_SOURCE:sofr?SOFR_SOURCE:fng?'Alternative.me':bls?'U.S. Bureau of Labor Statistics':bea?'U.S. Bureau of Economic Analysis':treasury?'U.S. Department of the Treasury':'Federal Reserve Board',
 rights:bok?BOK_MEMORY_RIGHTS:ndx?NDX_PE_RIGHTS:btc?BTC_RIGHTS:repo?REPO_RIGHTS:sofr?SOFR_RIGHTS:fng?'https://alternative.me/crypto/fear-and-greed-index/':bls?'https://www.bls.gov/developers/termsOfService.htm':bea?'https://www.bea.gov/help/faq/147':treasury?'https://www.copyright.gov/title17/92chap1.html':'https://www.federalreserve.gov/disclaimer.htm',
 unit:z1Flow?Z1_FLOW_UNIT:ndx?'ratio':btc?'USD':fng?'index points':monthly?'index level':treasury||policy||sofr?'percent':'USD millions',frequency:z1?'quarterly':fng||sofr||repo||btc||ndx?'daily':monthly?'monthly':treasury?'daily':policy?'event':'weekly',
 fields:bok?BOK_MEMORY_FIELDS:btc?['observationDate','PriceUSD','sourceTime']:repo?REPO_FIELDS:sofr?['observationDate','rawValue','revisionIndicator']:fng?['observationDate','rawValue','timestamp','classification']:bls?['observationMonth','rawValue','footnotes']:bea?['observationMonth','rawValue']:policy?['effectiveDate','lowerPct','upperPct','changeBp']:['observationDate',treasury?'2 Yr':'rawValue']};
}
function dateOk(s,d){return s.monthly?validDay(d+'-01'):validDay(d);}
function knownKeys(id,variant){return [...ARCHIVE_KEYS.filter(k=>k.id===id).map(k=>k.key),...OFFICIAL_GAP_KEYS.filter(k=>k.id===id&&k.variant===variant).map(k=>k.key),...[...RECURRING_RECEIPTS,...CURATED_REPORT_RECEIPTS].filter(k=>k.id===id&&k.variant===variant).map(k=>k.key)];}
// Source history window is exact candidate date range. Old Treasury wider row fields are projected by named 2 Yr.
// Fingerprint includes all relevant exact stored documents (no other portfolio data); CAS prevents stale writer.
const ownerToken="encode(sha256(convert_to(o.user_id::text,'UTF8')),'hex')";
function historyQuery(id,variant,first,last,followup){
 const s=spec(id,variant,first,followup);check(dateOk(s,first)&&dateOk(s,last)&&first<=last&&(!s.report||s.cdxHistory&&last<s.report.observation||first===last));
 const fixed=knownKeys(id,variant);check((fixed.length||s.bea||s.bootstrap)&&fixed.every(k=>/^[A-Za-z0-9_-]+$/.test(k)));
 const prefix=(s.report?'phase15_report_':'phase15_rec_')+id+'_'+variant+'_';
 const val=s.treasury?"jsonb_build_array(r.value->0,r.value->((select ordinality::int-1 from jsonb_array_elements_text(d.payload->'rowFields') with ordinality where value='2 Yr')))":'r.value';
 return `with owner as (select o.user_id,${ownerToken} as token from public.investlab_phase2_pilot_owner o where (select count(*) from public.investlab_phase2_pilot_owner)=1),
 protected as (select (select relrowsecurity and relforcerowsecurity from pg_class where oid='public.investlab_phase2_documents'::regclass)
 and not has_table_privilege('anon','public.investlab_phase2_documents','SELECT') and not has_table_privilege('anon','public.investlab_phase2_documents','INSERT') as ok),
 docs as (select d.document_key,d.revision,d.payload from public.investlab_phase2_documents d join owner using(user_id)
 where d.module='research_reference' and ((${fixed.length?'d.document_key in ('+fixed.map(k=>"'"+k+"'").join(',')+')':'false'}) or starts_with(d.document_key,'${prefix}')${s.bootstrap?` or d.payload->>'seriesId'='${s.series}'`:''})),
 rows as (select d.document_key, d.payload->>'collectedAt' as collected_at, d.payload->>'sourcePublishedOn' as published_on, ${val} as row
 from docs d cross join lateral jsonb_array_elements(d.payload->'rows') r(value) where r.value->>0 between '${first}' and '${last}'),
 inventory as (select coalesce(jsonb_agg(jsonb_build_array(document_key,revision,payload->>'seriesId',payload->>'variant',encode(sha256(convert_to(payload::text,'UTF8')),'hex')) order by document_key collate "C"),'[]'::jsonb) as keys from docs),
 row_inventory as (select coalesce(jsonb_agg(to_jsonb(rows) order by row->>0, collected_at nulls first,document_key collate "C"),'[]'::jsonb) as rows from rows)
 select (select token from owner) as owner_token,(select ok from protected) as protected,keys,
 encode(sha256(convert_to(keys::text,'UTF8')),'hex') as fingerprint,
 '${id}' as item_id,'${variant}' as variant,'${first}' as window_first,'${last}' as window_last,
 jsonb_array_length(ri.rows) as row_count,encode(sha256(convert_to(ri.rows::text,'UTF8')),'hex') as rows_fingerprint,
 ri.rows from inventory cross join row_inventory ri`;
}
export const historySQL=(id,variant,first,last,followup)=>historyQuery(id,variant,first,last,followup)+';';
function validateSource(s,sourceUrl,publishedOn,releaseId){
 check(typeof releaseId==='string'&&/^[A-Za-z0-9_.:-]{1,60}$/.test(releaseId));
 if(s.cdxHistory)check(sourceUrl===IRATES_CDX_SOURCE&&publishedOn===null&&validDay(releaseId)&&releaseId<s.report.observation);
 else if(s.report)check(sourceUrl===s.report.url&&publishedOn===s.report.published&&releaseId===s.report.observation);
 else if(s.route==='h41')check(validDay(publishedOn)&&releaseId===publishedOn&&sourceUrl==='https://www.federalreserve.gov/releases/h41/'+publishedOn.replaceAll('-','')+'/');
 else if(s.treasury)check(publishedOn===null&&/^https:\/\/home\.treasury\.gov\/resource-center\/data-chart-center\/interest-rates\/pages\/xml\?data=daily_treasury_yield_curve&field_tdr_date_value_month=\d{6}$/.test(sourceUrl));
 else if(s.bls)check(validDay(publishedOn)&&(publishedOn>(s.route==='cpi'?'2026-12-10':'2026-12-15')||s.bootstrap&&publishedOn==='2026-12-15')&&sourceUrl==='https://api.bls.gov/publicAPI/v1/timeseries/data/');
 else if(s.bok)check(validDay(publishedOn)&&publishedOn>='2026-12-22'&&releaseId===publishedOn&&sourceUrl===BOK_MEMORY_SOURCE);
 else if(s.z1)check(validDay(publishedOn)&&publishedOn>='2026-12-10'&&releaseId===publishedOn&&sourceUrl===Z1_MARGIN_SOURCE);
 else if(s.ndx)check(publishedOn===null&&ndxPeSource(sourceUrl)&&validDay(releaseId));
 else if(s.btc)check(publishedOn===null&&btcSourceWindow(sourceUrl)&&validDay(releaseId));
 else if(s.repo)check(publishedOn===null&&repoSourceWindow(sourceUrl)&&validDay(releaseId));
 else if(s.sofr)check(publishedOn===null&&sofrSourceWindow(sourceUrl)&&validDay(releaseId));
 else if(s.fng)check(publishedOn===null&&fngSource(sourceUrl)&&validDay(releaseId));
 else if(s.bea)check(validDay(publishedOn)&&publishedOn>='2026-12-23'&&sourceUrl==='https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx'&&releaseId===publishedOn);
 else check(sourceUrl==='https://www.federalreserve.gov/monetarypolicy/openmarket.htm'&&publishedOn===null);
}
export function prepareRecurring({id,variant,rows,sourceUrl,sourcePublishedOn,releaseId,collectedAt,retrievedOn,sourceSha256,sourceHashKind,rightsConfirmed,officialReportConfirmed,reportFactConfirmed,h41Snapshot,history,followup,intakeMode}){
 const coordinate=Array.isArray(rows)?rows[0]?.[0]:null;
 const s=spec(id,variant,coordinate,followup);
 const tracker=s.report?.reviewMode==='tracker-public-report';
 const credit=tracker&&Object.hasOwn(IRATES_CDX_KEYS,id);
 // A source observation date does not attest to a legal review. Preserve
 // legacy contracts while keeping the public tracker path independent.
 if(intakeMode==='tracker')check(!s.report||tracker);
 else check(intakeMode===undefined&&rightsConfirmed===true&&!tracker);
 if(tracker){
  check(s.report.sourceCheckedOn===retrievedOn&&s.report.rightsCheckedOn===null&&
   sourceHashKind==='normalized-selected-rows'&&sourceSha256===sha(rows));
  if(credit)check(validIratesCdxRow(id,[coordinate,rows[0][1],s.report.maturity,s.report.prints,IRATES_CDX_KEYS[id].model]));
 }
 check((s.report?reportFactConfirmed===true&&officialReportConfirmed!==true:officialReportConfirmed===true)&&validDay(retrievedOn)&&retrievedOn>='2026-12-27'&&validRecurringUtc(collectedAt)&&Date.parse(collectedAt)<=Date.now()&&new Date(Date.parse(collectedAt)+9*3600000).toISOString().slice(0,10)===retrievedOn);
 validateSource(s,sourceUrl,sourcePublishedOn,releaseId);check(sourcePublishedOn===null||sourcePublishedOn<=retrievedOn);check(hex(sourceSha256)&&['original-response-bytes','normalized-selected-rows'].includes(sourceHashKind));
 check(Array.isArray(rows)&&rows.length>0&&rows.length<=(s.fng||s.sofr||s.repo||s.btc||s.ndx||s.cdxHistory?1100:65));
 if(s.fng)check(rows.length<=fngSourceLimit(sourceUrl));
 const candidates=rows.map(canon);
 for(const [i,r] of candidates.entries()){
  check(r.length===s.fields.length&&dateOk(s,r[0])&&r[0]<=retrievedOn.slice(0,s.monthly?7:10)&&(!i||r[0]>candidates[i-1][0]));
  if(s.cdxHistory)check(validIratesCdxRow(id,r)&&r[0]<s.report.observation&&sourceHashKind==='normalized-selected-rows'&&s.report.rightsCheckedOn===retrievedOn);
  else if(s.report)check(candidates.length===1&&validCuratedRow(id,r,editionsFor(id,coordinate,followup))&&sourceHashKind==='normalized-selected-rows'&&(!s.report.rightsCheckedOn||s.report.rightsCheckedOn===retrievedOn));
  else if(s.bls)check(r[0]<sourcePublishedOn.slice(0,7)&&(!i||(Number(r[0].slice(0,4))-Number(candidates[i-1][0].slice(0,4)))*12+Number(r[0].slice(5))-Number(candidates[i-1][0].slice(5))===1)&&Array.isArray(r[2])&&r[2].every(n=>typeof n.code==='string'&&typeof n.text==='string')&&(r[1]===null?r[2].some(n=>n.code==='X'):dec(r[1])&&+r[1]>0));
  else if(s.bea)check(dec(r[1])&&+r[1]>0&&r[0]<sourcePublishedOn.slice(0,7));
  else if(s.sofr)check(validSofrRow(r));
  else if(s.repo)check(validRepoRow(r));
  else if(s.bok)check(validBokMemoryRow(r)&&r[0]<sourcePublishedOn.slice(0,7)&&sourceHashKind==='original-response-bytes'&&(!i||bokMonthOrdinal(r[0])===bokMonthOrdinal(candidates[i-1][0])+1)&&r[2]===(i===candidates.length-1?'provisional':'final'));
  else if(s.z1)check((s.z1Flow?validZ1FlowRow(r):validZ1MarginRow(r))&&r[0]<sourcePublishedOn&&sourceHashKind==='original-response-bytes'&&(!i||quarterOrdinal(r[0])===quarterOrdinal(candidates[i-1][0])+1));
  else if(s.ndx)check(validNdxPeRow(r));
  else if(s.btc)check(validBtcRow(r,collectedAt));
  else if(s.fng)check(typeof r[1]==='string'&&/^\d{1,3}$/.test(r[1])&&+r[1]<=100&&typeof r[2]==='string'&&/^\d{10}$/.test(r[2])&&Number(r[2])*1000<=Date.parse(collectedAt)&&new Date(Number(r[2])*1000).toISOString().slice(0,10)===r[0]&&['Extreme Fear','Fear','Neutral','Greed','Extreme Greed'].includes(r[3]));
  else if(s.policy)check(dec(r[1])&&dec(r[2])&&+r[1]>=0&&+r[2]<=100&&+r[1]<+r[2]&&Number.isInteger(r[3]));
  else check(dec(r[1])&&(s.treasury?+r[1]>-100&&+r[1]<100:+r[1]>0&&new Date(r[0]+'T00:00:00Z').getUTCDay()===3));
 }
 if(!s.report)check(recurringReleaseIdentity(s.route,{releaseId,publishedOn:sourcePublishedOn,last:candidates.at(-1)[0],sourceUrl}));
 if(s.bok)check(bokMonthOrdinal(candidates.at(-1)[0])===bokMonthOrdinal(sourcePublishedOn.slice(0,7))-1);
 if(s.route==='h41'){const selected=h41SelectedRows(h41Snapshot);check(h41Snapshot.releaseDate===sourcePublishedOn&&h41Snapshot.sourceUrl===sourceUrl&&JSON.stringify(selected[id])===JSON.stringify(candidates)&&sourceHashKind==='normalized-selected-rows'&&sha(h41Snapshot)===sourceSha256&&h41KnownScheduleAllows(sourcePublishedOn,collectedAt));}
 if(s.fng||s.sofr||s.repo||s.btc||s.ndx||s.cdxHistory)check(candidates.at(-1)[0]===releaseId);
 if(s.sofr||s.repo||s.btc){const w=s.sofr?sofrSourceWindow(sourceUrl):s.repo?repoSourceWindow(sourceUrl):btcSourceWindow(sourceUrl);check(candidates.every(r=>r[0]>=w.first&&r[0]<=w.last));}
 if(s.treasury)check(candidates.every(r=>r[0].slice(0,7).replace('-','')===sourceUrl.slice(-6)));
 const first=candidates[0][0],last=candidates.at(-1)[0];
 check(history?.protected===true&&hex(history.owner_token)&&hex(history.fingerprint)&&Array.isArray(history.keys)&&Array.isArray(history.rows)&&
  history.item_id===id&&history.variant===variant&&history.window_first===first&&history.window_last===last&&
  Number.isInteger(history.row_count)&&history.row_count===history.rows.length&&hex(history.rows_fingerprint));
 const fixed=knownKeys(id,variant),keys=new Set(history.keys.map(k=>k[0]));check(keys.size===history.keys.length&&fixed.every(k=>keys.has(k)));
 const prefix=(s.report?'phase15_report_':'phase15_rec_')+id+'_'+variant+'_';
 check(history.keys.every(k=>k[1]===1&&k[2]===s.series&&(k[3]===null||k[3]===variant)&&hex(k[4])&&(fixed.includes(k[0])||k[0].startsWith(prefix))));
 // Refuse a stored recurring key whose receipt was not yet committed. Reconcile it before a new write.
 check(history.keys.every(k=>fixed.includes(k[0])));
 const prior=new Map();
 for(const h of history.rows){check(keys.has(h.document_key)&&Array.isArray(h.row)&&dateOk(s,h.row[0])&&h.row[0]>=first&&h.row[0]<=last);
  const r=canon(h.row);check(r.length===s.fields.length);const old=prior.get(r[0]);
  if(old)check(h.collected_at&&(!old.collected_at||Date.parse(h.collected_at)>Date.parse(old.collected_at)));
  prior.set(r[0],{...h,row:r});
 }
 if(s.policy){check(candidates.length>=2&&prior.has(first)&&eq(prior.get(first).row,candidates[0]));for(let i=1;i<candidates.length;i++){const r=candidates[i],p=candidates[i-1];check(Math.abs((+r[1]- +p[1])*100-r[3])<1e-6&&Math.abs((+r[2]- +p[2])*100-r[3])<1e-6);}}
 const selected=[],supersedes=[];
 for(const r of candidates){
  const old=prior.get(r[0]);if(old&&eq(old.row,r))continue;
  if(old){
   // Monthly BLS revisions on a newly published edition only. Other unexpected conflicts require review.
   check(((s.monthly||s.z1)&&validDay(sourcePublishedOn)&&(!old.published_on||sourcePublishedOn>old.published_on)||s.sofr&&r[2]==='Y')&&(!old.collected_at||Date.parse(collectedAt)>Date.parse(old.collected_at)));
   supersedes.push([r[0],old.document_key]);
  }
  selected.push(r);
 }
 if(!selected.length)return {status:'duplicate'};
 const rowsSha=sha(selected),key=prefix+retrievedOn.replaceAll('-','')+'_'+rowsSha.slice(0,16);
 const payload={format:'INVESTLAB_PHASE15_OFFICIAL_GAP_V1',scope:'private-descriptive-only',approval:s.report?CURATED_APPROVAL:RECURRING_APPROVAL,itemId:id,seriesId:s.series,sourceProvider:s.provider,sourceUrl,rightsUrl:s.rights,unit:s.unit,frequency:s.frequency,variant,method:s.cdxHistory?'licensed attributed historical aggregates; missing dates only':tracker?'attributed public tracker observation':s.report?'one factual attributed report observation; no automated scraper':'official recurring release; changed/new rows only',sourceSha256:sourceHashKind==='normalized-selected-rows'?rowsSha:sourceSha256,sourceHashKind,normalizedRowsSha256:rowsSha,rowFields:s.fields,rows:selected,sourcePublishedOn,publishedAt:null,verifiedAvailableAt:null,collectedAt,retrievedOn,historicalPointInTimeEligible:false,modelEligible:false,estimated:!!(s.ndx||s.report||s.z1),version:rowsSha,releaseId,supersedes,...(s.alternative?{alternativeDefinition:s.alternative}:{}),...(s.cdxHistory?{sourceNotice:IRATES_CDX_ARCHIVE_NOTICE,sourceOrigin:IRATES_CDX_SOURCE,curatedReport:true,cdxHistory:true,reportReviewMode:'explicit-series-license',reportReviewBasis:IRATES_CDX_ARCHIVE_BASIS,rightsCheckedOn:s.report.rightsCheckedOn}:s.report?{sourceNotice:s.report.notice,sourceOrigin:s.report.original,curatedReport:true,...(s.report.reviewMode?{reportReviewMode:s.report.reviewMode,reportReviewBasis:s.report.reviewBasis,rightsCheckedOn:s.report.rightsCheckedOn}:{})}:s.bok?{sourceNotice:BOK_MEMORY_NOTICE,table:BOK_MEMORY_TABLE,indexBasis:'2020=100'}:s.z1Flow?{sourceNotice:Z1_FLOWS[id].notice,table:Z1_FLOWS[id].table}:s.z1?{sourceNotice:Z1_MARGIN_NOTICE,table:Z1_MARGIN_TABLE}:s.ndx?{sourceNotice:NDX_PE_NOTICE,sourceCanonical:NDX_PE_CANONICAL}:s.btc?{sourceNotice:BTC_NOTICE}:s.repo?{sourceNotice:repoNotice(retrievedOn)}:s.sofr?{sourceNotice:SOFR_NOTICE}:s.bls?{sourceNotice:BLS_NOTICE}:s.bea?{indexBasis:'2017=100; seasonally adjusted',table:'2.8.4'}:s.policy?{priorSampleEffectiveDate:'2023-07-27',coverageEnd:selected.at(-1)[0],priorSampleRef:'docs/phase2/fomc-source-samples-20261215.json'}:{})};
 if(tracker)Object.assign(payload,{sourceCheckedOn:s.report.sourceCheckedOn,kind:s.report.kind},
  credit?{maturity:s.report.maturity,prints:s.report.prints}:{});
 const receipt={id,key,series:s.series,variant,count:selected.length,missing:selected.filter(r=>r[1]===null).length,first:selected[0][0],last:selected.at(-1)[0],sha:payload.sourceSha256,rowsSha,url:sourceUrl,publishedOn:sourcePublishedOn,collectedAt,hashKind:sourceHashKind,recurring:!s.report,...(s.report?{curatedReport:true,...(s.cdxHistory?{cdxHistory:true}:{})}:{}),retrievedOn,releaseId};
 const priorQuery=historyQuery(id,variant,first,last,followup);
 const insertSQL=`begin isolation level serializable; with current_history as (${priorQuery}), saved as (
 insert into public.investlab_phase2_documents(user_id,module,document_key,revision,payload)
 select o.user_id,'research_reference','${key}',1,${json(payload)} from public.investlab_phase2_pilot_owner o cross join current_history h
 where h.protected and h.owner_token='${history.owner_token}' and ${ownerToken}=h.owner_token and h.fingerprint='${history.fingerprint}'
 and h.row_count=${history.row_count} and h.rows_fingerprint='${history.rows_fingerprint}'
 and h.keys=${json(history.keys)} and h.rows=${json(history.rows)}
 on conflict do nothing returning 1) select count(*) as inserted from saved; commit;`;
 const verifySQL=`select count(*) as exact_matches from public.investlab_phase2_documents d join public.investlab_phase2_pilot_owner o using(user_id)
 where (select count(*) from public.investlab_phase2_pilot_owner)=1 and ${ownerToken}='${history.owner_token}' and d.module='research_reference' and d.document_key='${key}' and d.revision=1 and d.payload=${json(payload)};`;
 return {status:'new-content',receipt,insertSQL,verifySQL};
}
// B219 scoped review remains mandatory for reviewed mode or a supplied review.
export function validateRecurringSourceReview(input){
 const review=input?.sourceReview;
 const isHttps=x=>{
  try{const u=new URL(x);return typeof x==='string'&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.port;}
  catch{return false;}
 };
 check(review&&review.id===input.id&&review.variant===input.variant&&review.sourceUrl===input.sourceUrl&&
  review.checkedOn===input.retrievedOn&&validDay(review.checkedOn)&&isHttps(review.sourceUrl)&&isHttps(review.termsUrl)&&
  review.automatedAccess===true&&review.privateRetention===true&&review.definitionVerified===true&&
  typeof review.basis==='string'&&review.basis.trim().length>0&&review.basis.length<=2000&&
  typeof review.definition==='string'&&review.definition.trim().length>0&&review.definition.length<=2000);
 return true;
}
export function prepareReviewedRecurring(input){
 validateRecurringSourceReview(input);
 // Do not back-date or rewrite the report's historical rightsCheckedOn; this
 // run-specific preflight is separate from observation/receipt metadata.
 return prepareRecurring(input);
}
export function prepareScheduledRecurring(input,mode='reviewed'){
 check(mode==='tracker'||mode==='reviewed');
 if(mode==='reviewed'||input.sourceReview!==undefined)return prepareReviewedRecurring(input);
 check(input.intakeMode==='tracker'&&input.rightsConfirmed===undefined);
 return prepareRecurring(input);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{if(process.argv[2]==='history')console.log(historySQL(...process.argv.slice(3)));
 else if(process.argv[2]==='review'){const input=JSON.parse(readFileSync(0,'utf8')),today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);check(input.retrievedOn===today);validateRecurringSourceReview(input);console.log('eligible');}
 else{const input=JSON.parse(readFileSync(0,'utf8')),today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);check(input.retrievedOn===today);const result=prepareScheduledRecurring(input,scheduledIntakeMode(process.env));if(result.status==='new-content')writeFileSync(process.argv[2],JSON.stringify(result),{flag:'wx',mode:0o600});console.log(result.status);}
 }catch{console.error('Phase15 recurring release blocked; inspect private current-source evidence.');process.exitCode=1;}
}
