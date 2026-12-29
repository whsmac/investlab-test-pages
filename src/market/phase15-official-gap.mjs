import {fngSource,fngSourceLimit} from './phase15-fng-policy.mjs';
import {markCuratedEvidence} from './phase15-limited-source.mjs';
import {TRACKER_FACT_RECEIPTS} from './phase15-tracker-fact-receipts.mjs';
import {projectTrackerFact} from './phase15-tracker-facts.mjs';
import {h41MissingDec23Detail} from './phase15-h41-calendar.mjs';
import {BOK_MEMORY_GROUP,BOK_MEMORY_SOURCE,BOK_MEMORY_RIGHTS,BOK_MEMORY_PROVIDER,BOK_MEMORY_TABLE,BOK_MEMORY_SERIES,BOK_MEMORY_FIELDS,BOK_MEMORY_ALTERNATIVE,BOK_MEMORY_NOTICE,validBokMemoryRow,bokMonthOrdinal} from './phase15-bok-memory-policy.mjs';
import {Z1_FLOWS,Z1_FLOW_UNIT,Z1_FLOW_DISPLAY_UNIT,validZ1FlowRow,quarterStart} from './phase15-z1-flow-policy.mjs';
import {Z1_MARGIN_SERIES,Z1_MARGIN_SOURCE,Z1_MARGIN_NOTICE,Z1_MARGIN_TABLE,Z1_MARGIN_ALTERNATIVE,quarterOrdinal,validZ1MarginRow} from './phase15-z1-margin-policy.mjs';
import {IRATES_CDX_SOURCE,IRATES_CDX_FIELDS,IRATES_CDX_KEYS,validIratesCdxRow,IRATES_CDX_ARCHIVE_NOTICE,IRATES_CDX_ARCHIVE_BASIS} from './phase15-irates-cdx-policy.mjs';
import {CURATED_REPORT_RECEIPTS} from './phase15-curated-report-receipts.mjs';
import {curatedReport,validCuratedRow,CURATED_APPROVAL} from './phase15-curated-report-policy.mjs';
import {NDX_PE_SERIES,NDX_PE_PROVIDER,NDX_PE_RIGHTS,NDX_PE_NOTICE,NDX_PE_CANONICAL,NDX_PE_ALTERNATIVE,ndxPeSource,validNdxPeRow} from './phase15-dollarliquidity-ndx-policy.mjs';
// Read-only projection of the 2026-12-27 private one-time intake. No collectors or writes.
import {OFFICIAL_GAP_KEYS,OFFICIAL_GAP_IDS} from './phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from './phase15-recurring-receipts.mjs';
import {RECURRING_APPROVAL,OFFICIAL_RECURRING} from './phase15-recurring-policy.mjs';
import {byId} from './phase15-registry.mjs';
import {BTC_SERIES,BTC_PROVIDER,BTC_RIGHTS,BTC_NOTICE,BTC_ALTERNATIVE,btcSourceWindow,validBtcRow} from './phase15-coinmetrics-policy.mjs';
import {REPO_SERIES,REPO_SOURCE,REPO_RIGHTS,repoNotice,REPO_FIELDS,REPO_ALTERNATIVE,repoSourceWindow,validRepoRow} from './phase15-nyfed-repo-policy.mjs';
import {SOFR_SERIES,SOFR_SOURCE,SOFR_RIGHTS,SOFR_NOTICE,sofrSourceWindow,validSofrRow} from './phase15-nyfed-sofr-policy.mjs';
import {validDay} from './phase15-model.mjs';
export {OFFICIAL_GAP_IDS};
export const RECURRING_PRIVATE_IDS=Object.freeze([...new Set([...OFFICIAL_GAP_IDS,...RECURRING_RECEIPTS.map(r=>r.id),...CURATED_REPORT_RECEIPTS.map(r=>r.id),...TRACKER_FACT_RECEIPTS.map(r=>r.id)])]);
export const ALL_PRIVATE_IDS=Object.freeze(['m2',...RECURRING_PRIVATE_IDS]);
export const BLS_NOTICE='BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.';
const check=v=>{if(!v)throw Error('1회 보강 보관판 범위·원천·무결성 확인 실패');};
const decimal=v=>typeof v==='string'&&/^-?\d+(\.\d+)?$/.test(v)&&Number.isFinite(+v);
const day=d=>Date.parse(d+'T00:00:00Z')/86400000;
const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const fedRights='https://www.federalreserve.gov/disclaimer.htm';
const isBls=id=>['cpi_headline','cpi_core','ppi_headline','ppi_core'].includes(id);
const baseIds=new Set(['fed_assets','bank_reserves','tga','us2y']);
async function digest(rows){
 // JSONB may reorder object properties; restore the canonical footnote order before hashing.
 const canonical=rows.map(r=>r.map(v=>Array.isArray(v)?v.map(n=>({code:n.code,text:n.text})):v));
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function projectOfficialGap(id,docs,{ownerId,today=new Date(),base=null,publicPolicy=null,manifest=OFFICIAL_GAP_KEYS,curatedFollowups=undefined}={}){
 if(manifest.some(k=>k.id===id&&k.trackerFact))return projectTrackerFact(id,docs,{ownerId,today,manifest});
 const baselineReport=curatedReport(id,null,curatedFollowups);
 if(baselineReport){
  const keys=manifest.filter(k=>k.id===id);check(keys.length&&docs.length===keys.length&&new Set(keys.map(k=>k.key)).size===keys.length&&typeof ownerId==='string'&&ownerId&&today instanceof Date&&byId.get(id)?.collectionHold&&byId.get(id).kind!=='multi'&&(byId.get(id).kind!=='flow'||baselineReport.flowBasis)&&!['vix','vxn'].includes(id));
  const rows=[];let latestReport=null,latestPayload=null,lastSuccessAt=null,historyRows=0;
  for(const k of [...keys].sort((a,b)=>a.first.localeCompare(b.first))){const matches=docs.filter(d=>d.document_key===k.key);check(matches.length===1);const d=matches[0],p=d.payload;
  if(k.cdxHistory===true){
   const report=baselineReport;check(Object.hasOwn(IRATES_CDX_KEYS,id)&&report.reviewMode==='explicit-series-license'&&k.curatedReport===true&&k.recurring===false&&k.series===report.series&&k.variant==='primary'&&k.url===IRATES_CDX_SOURCE&&validDay(k.first)&&validDay(k.last)&&k.first<=k.last&&k.last<report.observation&&k.count>0&&k.count<=1100&&k.missing===0&&k.publishedOn===null&&d.revision===1&&d.user_id===ownerId&&d.module==='research_reference');
   check(p?.format==='INVESTLAB_PHASE15_OFFICIAL_GAP_V1'&&p.approval===CURATED_APPROVAL&&p.scope==='private-descriptive-only'&&p.itemId===id&&p.seriesId===report.series&&p.variant==='primary'&&p.sourceProvider===report.provider&&p.sourceUrl===IRATES_CDX_SOURCE&&p.sourceOrigin===IRATES_CDX_SOURCE&&p.rightsUrl===report.rights&&p.sourceNotice===IRATES_CDX_ARCHIVE_NOTICE&&p.alternativeDefinition===report.alternativeDefinition&&p.unit==='bp'&&p.frequency==='daily'&&p.curatedReport===true&&p.cdxHistory===true&&p.estimated===true&&p.modelEligible===false&&p.historicalPointInTimeEligible===false&&p.sourcePublishedOn===null&&p.publishedAt===null&&p.verifiedAvailableAt===null&&p.reportReviewMode==='explicit-series-license'&&p.reportReviewBasis===IRATES_CDX_ARCHIVE_BASIS&&p.rightsCheckedOn===report.rightsCheckedOn&&p.retrievedOn===p.rightsCheckedOn&&p.retrievedOn===k.retrievedOn&&p.collectedAt===k.collectedAt&&Date.parse(p.collectedAt)<=today.getTime()&&new Date(Date.parse(p.collectedAt)+9*3600000).toISOString().slice(0,10)===p.retrievedOn&&p.releaseId===k.last&&p.releaseId===k.releaseId&&p.sourceHashKind==='normalized-selected-rows'&&k.hashKind==='normalized-selected-rows'&&p.version===k.rowsSha&&p.normalizedRowsSha256===k.rowsSha&&p.sourceSha256===k.sha&&k.sha===k.rowsSha&&Array.isArray(p.supersedes)&&!p.supersedes.length&&same(p.rowFields,IRATES_CDX_FIELDS)&&Array.isArray(p.rows)&&p.rows.length===k.count&&p.rows[0]?.[0]===k.first&&p.rows.at(-1)?.[0]===k.last&&await digest(p.rows)===k.rowsSha);
   for(const r of p.rows){const prior=rows.at(-1);check(validIratesCdxRow(id,r)&&r[0]<report.observation&&(!prior||r[0]>prior.date));rows.push({date:r[0],value:+r[1],estimated:true,expiration:r[2],printCount:r[3],quoteModel:r[4],breakBefore:!!prior&&(day(r[0])-day(prior.date)>1||prior.expiration!==r[2]),source:report.provider,sourceUrl:IRATES_CDX_SOURCE,version:p.version,collectedAt:p.collectedAt,sourcePublishedOn:null});historyRows++;}
   if(!lastSuccessAt||Date.parse(p.collectedAt)>Date.parse(lastSuccessAt))lastSuccessAt=p.collectedAt;
   continue;
  }
  const report=curatedReport(id,k.first,curatedFollowups);check(report&&report.series===baselineReport.series&&(!rows.length||k.first>rows.at(-1).date));
  check(k.curatedReport===true&&k.recurring===false&&k.series===report.series&&k.variant==='primary'&&k.url===report.url&&k.first===report.observation&&k.last===report.observation&&k.count===1&&k.missing===0&&k.publishedOn===report.published&&d.document_key===k.key&&d.revision===1&&d.user_id===ownerId&&d.module==='research_reference');
  check(p?.format==='INVESTLAB_PHASE15_OFFICIAL_GAP_V1'&&p.approval===CURATED_APPROVAL&&p.scope==='private-descriptive-only'&&p.itemId===id&&p.seriesId===report.series&&p.variant==='primary'&&p.sourceProvider===report.provider&&p.sourceUrl===report.url&&p.sourceOrigin===report.original&&p.rightsUrl===report.rights&&p.sourceNotice===report.notice&&(p.alternativeDefinition||null)===(report.alternativeDefinition||null)&&p.unit===report.unit&&p.frequency==='irregular'&&p.sourcePublishedOn===report.published&&p.curatedReport===true&&p.estimated===true&&p.modelEligible===false&&p.historicalPointInTimeEligible===false&&p.publishedAt===null&&p.verifiedAvailableAt===null&&p.version===k.rowsSha&&p.normalizedRowsSha256===k.rowsSha&&p.sourceHashKind==='normalized-selected-rows'&&p.sourceSha256===k.sha&&k.sha===k.rowsSha&&p.collectedAt===k.collectedAt&&p.retrievedOn===k.retrievedOn&&Date.parse(p.collectedAt)<=today.getTime()&&new Date(Date.parse(p.collectedAt)+9*3600000).toISOString().slice(0,10)===p.retrievedOn&&(p.sourcePublishedOn===null||p.sourcePublishedOn<=p.retrievedOn)&&p.releaseId===report.observation&&Array.isArray(p.supersedes)&&!p.supersedes.length&&same(p.rowFields,['observationDate','rawValue'])&&p.rows.length===1&&validCuratedRow(id,p.rows[0],curatedFollowups)&&await digest(p.rows)===k.rowsSha);
  check(report.observation<=p.retrievedOn&&(!report.reviewMode||p.reportReviewMode===report.reviewMode&&p.reportReviewBasis===report.reviewBasis&&p.rightsCheckedOn===report.rightsCheckedOn&&
   (report.reviewMode==='tracker-public-report'?p.sourceCheckedOn===report.sourceCheckedOn&&p.sourceCheckedOn===p.retrievedOn&&
    p.kind===report.kind&&p.rows[0][0]===k.first&&(!Object.hasOwn(IRATES_CDX_KEYS,id)||
     p.maturity===report.maturity&&p.prints===report.prints&&validIratesCdxRow(id,[k.first,p.rows[0][1],p.maturity,p.prints,IRATES_CDX_KEYS[id].model])):
    report.rightsCheckedOn===p.retrievedOn)));
  const previous=rows.at(-1);
  const credit=report.reviewMode==='tracker-public-report'&&Object.hasOwn(IRATES_CDX_KEYS,id);
  rows.push({date:report.observation,value:+p.rows[0][1],estimated:true,
   ...(report.reviewMode==='tracker-public-report'?{kind:report.kind}:{}),
   ...(credit?{expiration:p.maturity,printCount:p.prints,quoteModel:IRATES_CDX_KEYS[id].model}:{}),
   breakBefore:!!previous&&(day(report.observation)-day(previous.date)>1||(credit?previous.expiration!==p.maturity:!!previous.expiration)),...(report.flowBasis?{start:report.observation,end:report.observation,unit:report.unit,basis:report.flowBasis}:{}),source:report.provider,sourceUrl:report.url,version:p.version,collectedAt:p.collectedAt,sourcePublishedOn:report.published});
  latestReport=report;latestPayload=p;if(!lastSuccessAt||Date.parse(p.collectedAt)>Date.parse(lastSuccessAt))lastSuccessAt=p.collectedAt;
  }
  const report=latestReport,p=latestPayload;check(report&&p);
  return markCuratedEvidence({...byId.get(id),unit:report.unit,...(historyRows?{cadence:'일간'}:{}),...(report.flowBasis?{cadence:'일간',flowSpec:{approved:true,basis:report.flowBasis,unit:report.unit}}:{}),rows,private:true,curatedReport:true,...(report.alternativeDefinition?{alternativeDefinition:report.alternativeDefinition}:{}),status:'부분 자료',detail:'개별 보도/추정값 '+rows.length+'건 보존'+(historyRows?' · 공개 집계 이력 '+historyRows+'건, 최신 화면 반올림 값과 구분':'')+' · 공개 보고·추정과 공식 시세 원표 구분',datePrecision:'day',archiveCoverage:{complete:false,missing:[]},lastAsOf:report.observation,version:p.version,sourceRetrievedOn:p.retrievedOn,sourcePublishedOn:report.published,collectedAt:p.collectedAt,lastSuccessAt:null,lastPreservationAt:lastSuccessAt,estimated:true,modelEligible:false,sourceNotice:report.notice,sourceNoticeLink:report.rights,analysisNotes:[report.notice,...(historyRows?[IRATES_CDX_ARCHIVE_NOTICE]:[]),'트래커 정의/수치·기준일 실대조 미실시 · 관측 없는 날짜 및 과거 공백 보간 금지'],binding:{route:'private-research-reference-existing',source:report.provider,sourceUrl:report.url}});

 }
 const keys=manifest.filter(k=>k.id===id),bls=isBls(id),bea=['pce_headline','pce_core'].includes(id),bok=Object.hasOwn(BOK_MEMORY_SERIES,id),monthly=bls||bea||bok,policy=id==='fed_target_range',treasury=id==='us2y',fng=id==='fear_greed',sofr=id==='sofr',repo=Object.hasOwn(REPO_SERIES,id),btc=id==='btc',ndx=id==='nasdaq100_forward_pe',z1Flow=Object.hasOwn(Z1_FLOWS,id),z1=id==='margin_debt'||z1Flow;
 const fields=bok?BOK_MEMORY_FIELDS:btc?['observationDate','PriceUSD','sourceTime']:repo?REPO_FIELDS:sofr?['observationDate','rawValue','revisionIndicator']:fng?['observationDate','rawValue','timestamp','classification']:bls?['observationMonth','rawValue','footnotes']:bea?['observationMonth','rawValue']:policy?['effectiveDate','lowerPct','upperPct','changeBp']:['observationDate',treasury?'2 Yr':'rawValue'];
 const provider=bok?BOK_MEMORY_PROVIDER:ndx?NDX_PE_PROVIDER:btc?BTC_PROVIDER:repo?REPO_SOURCE:sofr?SOFR_SOURCE:fng?'Alternative.me':bls?'U.S. Bureau of Labor Statistics':bea?'U.S. Bureau of Economic Analysis':treasury?'U.S. Department of the Treasury':'Federal Reserve Board';
 const rights=bok?BOK_MEMORY_RIGHTS:ndx?NDX_PE_RIGHTS:btc?BTC_RIGHTS:repo?REPO_RIGHTS:sofr?SOFR_RIGHTS:fng?'https://alternative.me/crypto/fear-and-greed-index/':bls?'https://www.bls.gov/developers/termsOfService.htm':bea?'https://www.bea.gov/help/faq/147':treasury?'https://www.copyright.gov/title17/92chap1.html':fedRights;
 check(today instanceof Date&&Number.isFinite(today.getTime()));
 const dateLimit=today.toISOString().slice(0,10),retrievalLimit=new Date(today.getTime()+9*3600000).toISOString().slice(0,10),parts={primary:[],NSA:[],SA:[]};
 const documents=new Map(),editionRows=[];let lastCollectedAt=null;
 check(keys.length&&new Set(keys.map(k=>k.key)).size===keys.length&&typeof ownerId==='string'&&ownerId&&Array.isArray(docs)&&docs.length===keys.length);
 for(const k of [...keys].sort((a,b)=>(a.recurring?1:0)-(b.recurring?1:0)||String(a.collectedAt||'').localeCompare(String(b.collectedAt||'')))){
  const matches=docs.filter(d=>d?.document_key===k.key);check(matches.length===1);const d=matches[0],p=d.payload;
  check(d.user_id===ownerId&&d.module==='research_reference'&&d.revision===1&&p?.format==='INVESTLAB_PHASE15_OFFICIAL_GAP_V1'&&p.scope==='private-descriptive-only'&&p.approval===(k.recurring?RECURRING_APPROVAL:'HANSUK_PHASE15_OFFICIAL_20261227_ONCE')&&p.itemId===id&&p.seriesId===k.series&&p.variant===k.variant&&p.sourceProvider===provider&&p.sourceUrl===k.url&&p.rightsUrl===rights&&p.unit===(z1Flow?Z1_FLOW_UNIT:ndx?'ratio':btc?'USD':fng?'index points':monthly?'index level':treasury||policy||sofr?'percent':'USD millions')&&p.frequency===(z1?'quarterly':fng||sofr||repo||btc||ndx?'daily':monthly?'monthly':policy?'event':treasury?'daily':'weekly')&&p.sourceSha256===k.sha&&p.sourceHashKind===k.hashKind&&p.normalizedRowsSha256===k.rowsSha&&p.version===k.rowsSha&&p.sourcePublishedOn===k.publishedOn&&p.collectedAt===k.collectedAt&&p.retrievedOn===(k.recurring?k.retrievedOn:'2026-12-27')&&p.publishedAt===null&&p.verifiedAvailableAt===null&&p.estimated===(ndx||z1)&&p.modelEligible===false&&p.historicalPointInTimeEligible===false);
  check(same(p.rowFields,fields)&&Array.isArray(p.rows)&&p.rows.length===k.count&&p.rows[0]?.[0]===k.first&&p.rows.at(-1)?.[0]===k.last&&p.rows.filter(r=>r[1]===null).length===k.missing);
  if(bok)check(k.recurring&&k.variant==='primary'&&k.series===BOK_MEMORY_SERIES[id]&&k.url===BOK_MEMORY_SOURCE&&p.table===BOK_MEMORY_TABLE&&p.indexBasis==='2020=100'&&p.sourceNotice===BOK_MEMORY_NOTICE&&p.alternativeDefinition===BOK_MEMORY_ALTERNATIVE[id]&&p.sourcePublishedOn===p.releaseId&&p.sourcePublishedOn>='2026-12-22'&&p.sourceHashKind==='original-response-bytes');else if(z1Flow)check(k.recurring&&k.variant==='primary'&&k.series===Z1_FLOWS[id].series&&k.url===Z1_MARGIN_SOURCE&&p.sourceNotice===Z1_FLOWS[id].notice&&p.table===Z1_FLOWS[id].table&&p.alternativeDefinition===Z1_FLOWS[id].alternative&&p.sourcePublishedOn===p.releaseId&&p.sourcePublishedOn>='2026-12-10'&&p.sourceHashKind==='original-response-bytes');else if(z1)check(k.recurring&&k.variant==='primary'&&k.series===Z1_MARGIN_SERIES&&k.url===Z1_MARGIN_SOURCE&&p.sourceNotice===Z1_MARGIN_NOTICE&&p.table===Z1_MARGIN_TABLE&&p.alternativeDefinition===Z1_MARGIN_ALTERNATIVE&&p.sourcePublishedOn===p.releaseId&&p.sourcePublishedOn>='2026-12-10'&&p.sourceHashKind==='original-response-bytes');else if(ndx)check(k.recurring&&k.variant==='primary'&&k.series===NDX_PE_SERIES&&p.sourceNotice===NDX_PE_NOTICE&&p.sourceCanonical===NDX_PE_CANONICAL&&p.alternativeDefinition===NDX_PE_ALTERNATIVE&&p.sourcePublishedOn===null&&ndxPeSource(k.url));else if(btc)check(k.recurring&&k.variant==='primary'&&k.series===BTC_SERIES&&p.sourceNotice===BTC_NOTICE&&p.alternativeDefinition===BTC_ALTERNATIVE&&p.sourcePublishedOn===null&&btcSourceWindow(k.url));else if(repo)check(k.recurring&&k.variant==='primary'&&k.series===REPO_SERIES[id]&&p.sourceNotice===repoNotice(p.retrievedOn)&&p.alternativeDefinition===REPO_ALTERNATIVE[id]&&p.sourcePublishedOn===null&&repoSourceWindow(k.url));else if(sofr)check(k.recurring&&k.variant==='primary'&&k.series===SOFR_SERIES&&p.sourceNotice===SOFR_NOTICE&&sofrSourceWindow(k.url));else if(bls)check(p.sourceNotice===BLS_NOTICE&&['NSA','SA'].includes(k.variant)&&(id!=='ppi_core'||k.recurring&&p.alternativeDefinition===OFFICIAL_RECURRING.ppi_core.alternative));else if(bea)check(k.recurring&&k.variant==='SA'&&p.indexBasis==='2017=100; seasonally adjusted'&&p.table==='2.8.4'&&k.series===(id==='pce_core'?'DPCCRG':'DPCERG')&&p.sourceUrl==='https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx');else if(fng)check(k.recurring&&k.variant==='primary'&&p.alternativeDefinition===OFFICIAL_RECURRING.fear_greed.alternative&&p.seriesId==='ALTERNATIVE_ME_BITCOIN_FNG'&&fngSource(p.sourceUrl)&&p.rows.length<=fngSourceLimit(p.sourceUrl));else check(k.variant==='primary');
  if(k.recurring)check(OFFICIAL_RECURRING[id]?.series[k.variant]===k.series&&validDay(k.retrievedOn)&&k.retrievedOn<=retrievalLimit&&typeof k.releaseId==='string'&&p.releaseId===k.releaseId&&Array.isArray(p.supersedes)&&p.supersedes.every(x=>Array.isArray(x)&&x.length===2&&typeof x[0]==='string'&&typeof x[1]==='string')&&new Set(p.supersedes.map(x=>x[0])).size===p.supersedes.length&&typeof p.collectedAt==='string'&&Number.isFinite(Date.parse(p.collectedAt))&&Date.parse(p.collectedAt)<=today.getTime()&&new Date(Date.parse(p.collectedAt)+9*3600000).toISOString().slice(0,10)===p.retrievedOn&&(!(monthly||z1)||validDay(p.sourcePublishedOn)&&p.sourcePublishedOn<=p.retrievedOn));
  const collectedAt=p.collectedAt?new Date(p.collectedAt).toISOString():null;
  if(collectedAt){check(Date.parse(collectedAt)<=today.getTime());if(!lastCollectedAt||Date.parse(collectedAt)>Date.parse(lastCollectedAt))lastCollectedAt=collectedAt;}
  const consumedSupersedes=new Set();
  if(policy)check(p.priorSampleEffectiveDate==='2023-07-27'&&p.coverageEnd===(k.recurring?k.last:'2026-12-10')&&p.priorSampleRef==='docs/phase2/fomc-source-samples-20261215.json');
  let previous=null;
  for(const r of p.rows){
   check(Array.isArray(r)&&r.length===fields.length);const date=monthly?r[0]+'-01':r[0];
   check(validDay(date)&&date<=dateLimit&&(!previous||date>previous));previous=date;
   if(bls){check(Array.isArray(r[2])&&r[2].every(n=>typeof n?.code==='string'&&typeof n.text==='string')&&(r[1]===null?r[2].some(n=>n.code==='X'):decimal(r[1])&&+r[1]>0));}
   else if(bea)check(decimal(r[1])&&+r[1]>0);
   else if(bok)check(validBokMemoryRow(r)&&r[0]<p.sourcePublishedOn.slice(0,7));
   else if(z1)check((z1Flow?validZ1FlowRow(r):validZ1MarginRow(r))&&date<p.sourcePublishedOn);
   else if(ndx)check(validNdxPeRow(r));
   else if(btc){const w=btcSourceWindow(k.url);check(validBtcRow(r,p.collectedAt)&&r[0]>=w.first&&r[0]<=w.last);}
   else if(repo){const w=repoSourceWindow(k.url);check(validRepoRow(r)&&r[0]>=w.first&&r[0]<=w.last);}
   else if(sofr){const w=sofrSourceWindow(k.url);check(validSofrRow(r)&&r[0]>=w.first&&r[0]<=w.last);}
   else if(fng)check(typeof r[1]==='string'&&/^\d{1,3}$/.test(r[1])&&+r[1]<=100&&typeof r[2]==='string'&&/^\d{10}$/.test(r[2])&&Number(r[2])*1000<=Date.parse(p.collectedAt)&&new Date(Number(r[2])*1000).toISOString().slice(0,10)===date&&['Extreme Fear','Fear','Neutral','Greed','Extreme Greed'].includes(r[3]));
   else if(policy)check(decimal(r[1])&&decimal(r[2])&&+r[1]>=0&&+r[2]<=100&&+r[1]<+r[2]&&Number.isInteger(r[3]));
   else check(decimal(r[1])&&(treasury?+r[1]>-100&&+r[1]<100:+r[1]>0&&new Date(date+'T00:00:00Z').getUTCDay()===3));
   const entry={date,value:policy?{lower:+r[1],upper:+r[2]}:r[1]===null?null:+r[1],source:provider,sourceUrl:k.url,version:p.version,publishedAt:null,collectedAt,sourcePublishedOn:p.sourcePublishedOn,retrievedOn:p.retrievedOn,...(bok?{provisional:r[2]==='provisional'}:btc?{sourceTime:r[2]}:repo?{operationIds:r[2]}:sofr?{revisionIndicator:r[2]}:fng?{sourceTimestamp:r[2],classification:r[3]}:bls?{footnotes:r[2]}:policy?{effectiveDate:date,changeBp:r[3]}:{})};
   const coordinate=k.variant+'|'+date,previousDoc=documents.get(coordinate);
   if(previousDoc){check(k.recurring&&(monthly||z1||sofr&&r[2]==='Y')&&p.supersedes.some(x=>x[0]===r[0]&&x[1]===previousDoc.key)&&(!previousDoc.entry.collectedAt||Date.parse(collectedAt)>Date.parse(previousDoc.entry.collectedAt))&&(!(monthly||z1)||!previousDoc.entry.sourcePublishedOn||p.sourcePublishedOn>previousDoc.entry.sourcePublishedOn));consumedSupersedes.add(r[0]);editionRows.push(previousDoc.entry);parts[k.variant]=parts[k.variant].filter(x=>x.date!==date);}
   else if(k.recurring)check(!p.supersedes.some(x=>x[0]===r[0]));
   documents.set(coordinate,{key:k.key,entry});parts[k.variant].push(entry);
  }
  if(k.recurring)check(consumedSupersedes.size===p.supersedes.length);
  check(await digest(p.rows)===k.rowsSha);
 }
 function ordered(rows){rows.sort((a,b)=>a.date.localeCompare(b.date));check(rows.every((r,i)=>!i||r.date>rows[i-1].date));return rows;}
 for(const rows of Object.values(parts))ordered(rows);
 function continuous(rows,monthly=false){
  let prev=null,missing=false;const out=[];
  for(const r of rows){if(r.value===null){missing=true;continue;}const breakBefore=!!prev&&(missing||(monthly?month(r.date)-month(prev.date)>1:day(r.date)-day(prev.date)>7));out.push({...r,breakBefore});prev=r;missing=false;}
  return out;
 }
 const recurring=keys.some(k=>k.recurring);
 let rows,extra={},partial=false,detail=recurring?'본인 정기 수집 보관본 · 공유/모델 사용 금지 · 최초 가용시각 미확인':'본인 1회 보강 보관본 · 최초 가용시각 미확인 · 공유/모델 사용 금지';
 if(bls){
  rows=continuous(parts.NSA,true);const sa=continuous(parts.SA,true);check(rows.length&&sa.length);
  partial=rows.at(-1).date!==sa.at(-1).date||parts.NSA.at(-1).value===null||parts.SA.at(-1).value===null;
  const missingMonths=[...new Set(parts.NSA.concat(parts.SA).filter(r=>r.value===null).map(r=>r.date.slice(0,7)))].sort();
  extra={datePrecision:'month',valueBasis:'monthly-index-level',seasonallyAdjustedRows:sa,sourceNotice:BLS_NOTICE,analysisNotes:['BLS 원천 조회일 '+rows.at(-1).retrievedOn+' · NSA 전년비 / SA 전월비·3개월 연율',...(editionRows.length?['보관 정정판 '+editionRows.length+'건 · 원판 불변 보존']:[]),...(missingMonths.length?['원천 결측 기준월 '+missingMonths.join(', ')+' · 해당 산식/차트 공백 유지']:[]),...rows.at(-1).footnotes.map(n=>n.text)],missing:parts.NSA.concat(parts.SA).filter(r=>r.value===null).length};
 }else if(bea){
  rows=continuous(parts.SA,true);check(rows.length);
  extra={datePrecision:'month',valueBasis:'monthly-index-level',seasonallyAdjustedRows:rows,analysisNotes:['BEA Table 2.8.4 · 2017=100 계절조정 지수 · 전년비/전월비/3개월 연율 동일 SA 원표 산출',...(editionRows.length?['보관 정정판 '+editionRows.length+'건 · 원판 불변 보존']:[])],missing:0};
 }else if(fng){
  rows=parts.primary.map((r,i)=>({...r,breakBefore:i>0&&day(r.date)-day(parts.primary[i-1].date)>1}));check(rows.length);const missing=rows.slice(1).reduce((n,r,i)=>n+Math.max(0,day(r.date)-day(rows[i].date)-1),0);extra={analysisNotes:['Alternative.me 비트코인 심리지수 · 0~100점 · 원천 분류 '+rows.at(-1).classification+' · 날짜 UTC · 원천 게시시각 별도 미확인',...(missing?['관측일 공백 '+missing+'일 · 보간 없음']:[])],missing};detail+=' · Alternative.me 제공 · Muse 확인: 형님과 공급자 동일 · 수치/기준일 미대조';partial=missing>0;
 }else if(bok){
  rows=continuous(parts.primary,true);check(rows.length);
  const recent=rows.filter(r=>month(r.date)>=month(rows.at(-1).date)-36);
  partial=recent.length!==37||recent.slice(1).some(r=>r.breakBefore);
  check(rows.slice(0,-1).every(r=>!r.provisional));
  extra={label:(id==='dram_price'?'DRAM':'NAND/플래시메모리')+' · 한국은행 생산자물가지수 대안',unit:'지수 (2020=100)',cadence:'월간',datePrecision:'month',sourceNotice:BOK_MEMORY_NOTICE,sourceNoticeLink:BOK_MEMORY_RIGHTS,alternativeDefinition:BOK_MEMORY_ALTERNATIVE[id],referencePending:true,analysisNotes:[BOK_MEMORY_ALTERNATIVE[id],BOK_MEMORY_NOTICE,'최신 기준월 '+rows.at(-1).date.slice(0,7)+' · '+(rows.at(-1).provisional?'잠정치':'확정치')+' · 공식 공표일 '+rows.at(-1).sourcePublishedOn+' · 월별 기준월 관측 및 기간 변화율만 제공',...(editionRows.length?['보관 정정판 '+editionRows.length+'건 · 원판 불변 보존']:[])]};
  detail+=' · 원자료 '+(rows.at(-1).provisional?'잠정치':'확정치')+' · 달러 현물/계약가격 아님';
 }else if(z1Flow){
  const s=Z1_FLOWS[id];
  rows=parts.primary.map((r,i)=>({...r,rawSaar:r.value,value:r.value/4,start:quarterStart(r.date),end:r.date,unit:Z1_FLOW_DISPLAY_UNIT,basis:s.basis,estimated:true,breakBefore:i>0&&quarterOrdinal(r.date)!==quarterOrdinal(parts.primary[i-1].date)+1}));check(rows.length);
  const recent=rows.filter(r=>quarterOrdinal(r.date)>=quarterOrdinal(rows.at(-1).date)-12);
  partial=recent.length!==13||recent.slice(1).some(r=>r.breakBefore);
  extra={label:s.label,unit:Z1_FLOW_DISPLAY_UNIT,cadence:'분기',flowSpec:{approved:true,basis:s.basis,unit:Z1_FLOW_DISPLAY_UNIT},sourceNotice:s.notice,sourceNoticeLink:fedRights,alternativeDefinition:s.alternative,referencePending:true,analysisNotes:[s.alternative,s.notice,'관측일 분기말 · 실제 공표일 별도 · 1일/1주/1개월 불가 · 원표 연율 보존, 계절조정 분기값만 누적',...(editionRows.length?['보관 정정판 '+editionRows.length+'건 · 원판 불변 보존']:[])]};
  detail+=' · 연준 공식 분기 통계 대안 · 일간 원자료 아님';
 }else if(z1){
  rows=parts.primary.map((r,i)=>({...r,estimated:true,breakBefore:i>0&&quarterOrdinal(r.date)!==quarterOrdinal(parts.primary[i-1].date)+1}));check(rows.length);
  const recent=rows.filter(r=>quarterOrdinal(r.date)>=quarterOrdinal(rows.at(-1).date)-12);
  partial=recent.length!==13||recent.slice(1).some(r=>r.breakBefore);
  extra={label:'FINRA 신용잔고 · 연준 분기 대안',unit:'USD 백만',cadence:'분기',sourceNotice:Z1_MARGIN_NOTICE,sourceNoticeLink:fedRights,alternativeDefinition:Z1_MARGIN_ALTERNATIVE,referencePending:true,analysisNotes:[Z1_MARGIN_ALTERNATIVE,Z1_MARGIN_NOTICE,'분기말 관측일 · 발표일 별도 · 1일/1주/1개월 변화 및 월별 보간 금지',...(editionRows.length?['보관 정정판 '+editionRows.length+'건 · 원판 불변 보존']:[])]};
  detail+=' · 연준 공식 추정 통계 (FINRA 원자료 아님)';
 }else if(ndx){
  rows=parts.primary.map((r,i)=>({...r,estimated:true,breakBefore:i>0&&day(r.date)-day(parts.primary[i-1].date)>1}));check(rows.length);
  const missing=rows.slice(1).reduce((n,r,i)=>n+Math.max(0,day(r.date)-day(rows[i].date)-1),0);
  extra={sourceNotice:"보관 당시 안내 · "+NDX_PE_NOTICE+" 2026-12-29 응답의 새 안내와 구분합니다.",sourceNoticeLink:NDX_PE_RIGHTS,alternativeDefinition:NDX_PE_ALTERNATIVE,missing,analysisNotes:[NDX_PE_ALTERNATIVE,'제공된 날짜만 보존 · 10년 평균 및 미확보 과거 구간 추정 금지',...(missing?['원천 날짜 공백 '+missing+'일 · 보간 금지']:[])]};partial=true;detail+=' · 예상 실적 기반 산출값 · 3년 이력 미완료';
 }else if(btc){
  rows=parts.primary.map((r,i)=>({...r,breakBefore:i>0&&day(r.date)-day(parts.primary[i-1].date)>1}));check(rows.length);
  const missing=rows.slice(1).reduce((n,r,i)=>n+Math.max(0,day(r.date)-day(rows[i].date)-1),0);
  extra={sourceNotice:BTC_NOTICE,sourceNoticeLink:BTC_RIGHTS,alternativeDefinition:BTC_ALTERNATIVE,missing,analysisNotes:[BTC_ALTERNATIVE,'UTC 관측일 종료 기준 · 원천 timestamp 보존 · 원천 게시/최초 가용시각 별도 미확인',...(missing?['원천 날짜 공백 '+missing+'일 · 보간 금지']:[])]};partial=missing>0;detail+=' · 공식 공급자 산출 기준가격';
 }else if(repo){
  rows=continuous(parts.primary);check(rows.length);
  extra={sourceNotice:repoNotice(rows.at(-1).retrievedOn),sourceNoticeLink:REPO_RIGHTS,alternativeDefinition:REPO_ALTERNATIVE[id],analysisNotes:[REPO_ALTERNATIVE[id],'운용일 기준 USD 백만 · 실제 낙찰 결과 합산 · 원천 조회 '+rows.at(-1).retrievedOn+' · 미공표일 0/보간 금지','마지막 관측 운용 건수 '+rows.at(-1).operationIds.split(';').length+' · 정규 판별하지 않음']};detail+=' · 공식 운용 대안';
 }else if(sofr){
  rows=continuous(parts.primary);check(rows.length);
  extra={sourceNotice:SOFR_NOTICE,sourceNoticeLink:SOFR_RIGHTS,analysisNotes:['뉴욕연준 공식 일별 SOFR · effectiveDate(금리 기준일), % · 원천 조회일 '+rows.at(-1).retrievedOn+' · 발표/최초 가용시각 추정 금지 · 주말/휴일 및 원천 공백 보간 금지','API 원천 rate 필드 percentRate · 공식 정정 표시 Y만 보관판 정정 연결',...(editionRows.length?['보관 정정판 '+editionRows.length+'건 · 원판 불변 보존']:[])]};detail+=' · 뉴욕연준 원천 일별 SOFR · FRED 재수집 없음';
 }else if(policy){
  rows=parts.primary;const anchor=publicPolicy?.rows?.find(r=>r.effectiveDate==='2023-07-27');
  if(anchor){check(anchor.value&&Number.isFinite(anchor.value.lower)&&Number.isFinite(anchor.value.upper));rows=[{...anchor,date:anchor.effectiveDate},...rows];}
  for(let i=1;i<rows.length;i++){const a=rows[i-1].value,b=rows[i].value;check(Math.abs((b.lower-a.lower)*100-rows[i].changeBp)<1e-6&&Math.abs((b.upper-a.upper)*100-rows[i].changeBp)<1e-6);}
  partial=!anchor;extra={dateRule:'정책 효력일 · 발표시각 별도',effectiveCoverage:{complete:!!anchor,start:anchor?.effectiveDate||null,end:rows.at(-1).date}};
  detail+=' · 변경 효력일 '+rows.at(-1).date+'까지 · 이후 적용 여부 재확인 안 함'+(anchor?'':' · 기존 시작 표본 미복원');
 }else{
  const old=base?.rows||[];partial=baseIds.has(id)&&(!old.length||base.archiveCoverage?.complete===false);
  const merged=ordered([...old,...parts.primary]);
  rows=continuous(merged);
  // Preserve explicit existing missing-value breaks unless an actual intervening new observation filled the interval.
  const prior=new Map(old.map((r,i)=>[r.date,old[i-1]?.date])),oldRows=new Map(old.map(r=>[r.date,r]));
  rows=rows.map((r,i)=>({...r,breakBefore:r.breakBefore||!!(i&&oldRows.get(r.date)?.breakBefore&&prior.get(r.date)===rows[i-1].date)}));
  detail+=treasury?' · 명목 2년물, 기존 보관본과 날짜 중복 없이 병합':' · H.4.1 수요일 잔액'+(rows.some(r=>r.date==='2026-12-23')?'':h41MissingDec23Detail(today));
  if(partial)detail+=' · 기존 보관 구간 일부 미복원';
 }
 check(rows.length);const latest=rows.at(-1),status=partial?'부분 자료':'보존 자료 조회';
 return {...byId.get(id),rows,private:true,status,detail,datePrecision:'day',archiveCoverage:{complete:!partial,missing:base?.archiveCoverage?.missing||[]},lastAsOf:monthly?latest.date.slice(0,7):latest.date,version:latest.version,sourceRetrievedOn:latest.retrievedOn||null,sourcePublishedOn:latest.sourcePublishedOn||null,collectedAt:latest.collectedAt,lastSuccessAt:lastCollectedAt,estimated:ndx||z1,modelEligible:false,binding:{route:'private-research-reference-existing',source:latest.source,sourceUrl:latest.sourceUrl},...extra};
}

