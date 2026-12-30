import {readExactDocuments,DocumentIdentityError} from './phase15-account-read.mjs';
// Append-only individual public report facts. No source feed, raw table,
// or automatic promotion to model inputs / tracker acceptance.
import {contractLabel,contractTable,contractCoverage} from './phase15-contracts.mjs';
import {byId} from './phase15-registry.mjs';
import {validDay} from './phase15-model.mjs';
import {publicTableEvidence} from './phase15-contract-public-editions.mjs';
export const DAILY_REPORT_RECEIPTS=Object.freeze([
 Object.freeze({key:'phase15_daily_report_facts_20261228_82e46af8a6f1ebf1',count:17,version:'82e46af8a6f1ebf15beef862eafcd971696d020072102769a8f867ce82776b58',collectedAt:'2026-12-28T12:14:21.000Z',retrievedOn:'2026-12-28'}),
 Object.freeze({"key":"phase15_daily_report_facts_20261228_de02c9c035b77559","count":27,"version":"de02c9c035b77559a49439a9259719a259dbcf0ce26f0bb8a72ea111d58f8619","collectedAt":"2026-12-28T13:06:02.013Z","retrievedOn":"2026-12-28"}),
 Object.freeze({"key":"phase15_daily_report_facts_20261228_11475eac6063ab9d","count":11,"version":"11475eac6063ab9d06b56c46bbe6ec98e989abaf3dec17acb9ab23ea8b606382","collectedAt":"2026-12-28T13:16:14.192Z","retrievedOn":"2026-12-28"}),
 Object.freeze({"key":"phase15_daily_report_facts_20261228_f2ced684bf486925","count":16,"version":"f2ced684bf4869254b44aaaa0a13c216c0ce1e6da78861875c0928625b510225","collectedAt":"2026-12-28T13:23:25.062Z","retrievedOn":"2026-12-28"}),
 Object.freeze({"key":"phase15_daily_report_facts_20261228_d0d4fa5fd200d994","count":5,"version":"d0d4fa5fd200d9941e76ae864d76b1a793c09616c8f2b1abf4f246cbfc300219","collectedAt":"2026-12-28T13:28:24.823Z","retrievedOn":"2026-12-28"})
]);
const check=ok=>{if(!ok)throw Error('개별 보도 보관판 복원 실패');};
const validDate=d=>d===null||validDay(d);
const text=s=>typeof s==='string'&&s.length>0;
const isContract=id=>id==='dram'||id==='ssd_nand';
const safeUrl=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const arity={'forecast-range':2,'reported-range':2,'forecast-estimate':1,'reported-estimate':1,'reported-spot':1,'reported-close':1,'reported-index':1,'reported-flow':1,'reported-spread':1,'reported-ask':1,'scenario-estimate':1,'forecast-direction':0,'forecast-one-sided':2};
function reportRow(raw,receipt){
 check(Array.isArray(raw)&&raw.length===12);
 const [id,target,label,kind,values,unit,asOf,sourceDate,dateKind,source,url,note]=raw;
 check(text(label)&&Object.hasOwn(arity,kind)&&Array.isArray(values)&&values.length===arity[kind]&&text(unit)&&validDate(asOf)&&validDate(sourceDate)&&(asOf||sourceDate)&&(!asOf||asOf<=receipt.retrievedOn)&&(!sourceDate||sourceDate<=receipt.retrievedOn)&&text(dateKind)&&text(source)&&safeUrl(url)&&text(note));
 check(values.every((n,i)=>Number.isFinite(n)||kind==='forecast-one-sided'&&i===1&&n===null));
 if(kind.endsWith('-range'))check(values[0]<=values[1]);
 if(isContract(id))check(label===contractLabel(id,target)&&!(id==='dram'&&target==='2027-Q2')&&unit==='% QoQ'&&sourceDate&&asOf===null&&kind!=='reported-spot'&&kind!=='reported-estimate'&&values.filter(Number.isFinite).every(v=>v>=-100));
 else check(byId.has(id)&&!kind.endsWith('-range')&&kind!=='forecast-one-sided'&&(target===null||/^CY\d{4}$/.test(target)||id==='nasdaq100_futures'&&kind==='reported-close'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(target)));
 if(kind==='reported-spot')check(asOf!==null);
 if(kind==='reported-close')check(!isContract(id)&&(['dow','nasdaq','sox','vix'].includes(id)&&target===null||id==='nasdaq100_futures'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(target))&&asOf&&values[0]>0&&unit===(id==='vix'?'포인트':'지수 포인트'));
 if(kind==='reported-index')check(id==='cnn_fear_greed'&&target===null&&asOf&&unit==='포인트'&&Number.isInteger(values[0])&&values[0]>=0&&values[0]<=100);
 if(kind==='reported-close'&&id==='nasdaq100_futures')check(target==='2027-03'&&label==='NQH27 2027년 3월물 Yahoo 일별 Close'&&source==='Yahoo Finance · NQH27.CME');
 if(kind==='reported-spread')check(id==='hy_spread'&&target===null&&asOf&&unit==='%'&&values[0]>=0);
 if(kind==='reported-ask')check(id==='gpu_price'&&target===null&&asOf&&unit==='USD/H100 PCIe 80GB card'&&label==='H100 PCIe 80GB eBay 최저 추적 호가 (GPUDojo)'&&source==='GPUDojo'&&values[0]>0);
 if(kind==='scenario-estimate')check(id==='algo_buying'&&target===null&&asOf===null&&sourceDate&&unit==='USD 십억'&&source==='Goldman Sachs CTA 모델 · Neil K Sethi 보도'&&['미국 주식 향후 1주 CTA 순매수 전망 · 상승','미국 주식 향후 1주 CTA 순매수 전망 · 횡보','미국 주식 향후 1주 CTA 순매수 전망 · 하락'].includes(label));
 if(kind==='reported-flow')check(id==='btc_etf'&&target===null&&asOf&&unit==='USD 백만');
 return {id,target,label,kind,values:values.slice(),unit,asOf,sourceDate,dateKind,source,url,note,collectedAt:receipt.collectedAt,retrievedOn:receipt.retrievedOn,version:receipt.version};
}
async function digest(rows){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows)));
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function projectDailyReportFacts(docs,{ownerId,today=new Date(),manifest=DAILY_REPORT_RECEIPTS}={}){
 check(text(ownerId)&&Array.isArray(docs)&&docs.length===manifest.length&&new Set(manifest.map(r=>r.key)).size===manifest.length&&new Set(docs.map(d=>d?.document_key)).size===docs.length);
 const all=[];
 for(const r of manifest){
  const d=docs.find(x=>x.document_key===r.key),p=d?.payload;
  check(d?.user_id===ownerId&&d.module==='research_reference'&&d.revision===1&&p?.format==='INVESTLAB_PHASE15_DAILY_REPORT_FACTS_V1'&&p.scope==='private-descriptive-only'&&p.modelEligible===false&&p.historicalPointInTimeEligible===false&&p.collectedAt===r.collectedAt&&p.retrievedOn===r.retrievedOn&&Date.parse(r.collectedAt)<=today.getTime()&&new Date(Date.parse(r.collectedAt)+9*3600000).toISOString().slice(0,10)===r.retrievedOn&&p.version===r.version&&r.key==='phase15_daily_report_facts_'+r.retrievedOn.replaceAll('-','')+'_'+r.version.slice(0,16)&&Array.isArray(p.rows)&&p.rows.length===r.count&&await digest(p.rows)===r.version);
  all.push(...p.rows.map(raw=>reportRow(raw,r)));
 }
 // Daily rechecks of the same fact do not become new observations. Retain revisions
 // with a distinct source date or fact, and never collapse different definitions.
 const unique=new Map();
 for(const fact of all.sort((a,b)=>a.collectedAt.localeCompare(b.collectedAt))){
  const key=JSON.stringify([fact.id,fact.target,fact.label,fact.kind,fact.values,fact.unit,fact.asOf,fact.sourceDate,fact.source,fact.url]);
  if(!unique.has(key))unique.set(key,fact);
 }
 return [...unique.values()];
}
// Only previously validated immutable batches may be reused, in the same
// current-tab owner context. The key is an actual result, not file metadata.
const reportRetry=new WeakMap();
export async function readDailyReportFacts(client,{ownerId,today,isCurrent=()=>true,manifest=DAILY_REPORT_RECEIPTS,resume=null}={}){
 check(text(ownerId)&&isCurrent()&&Array.isArray(manifest)&&new Set(manifest.map(r=>r.key)).size===manifest.length&&Number.isFinite(+today));
 const signature=JSON.stringify(manifest),prior=resume&&reportRetry.get(resume);
 if(resume)check(prior&&prior.ownerId===ownerId&&prior.signature===signature&&+today>=prior.checkedAt);
 const verified=prior?new Map(prior.verified):new Map(),missing=manifest.filter(r=>!verified.has(r.key));
 // One grouped read per up-to-20 exact immutable receipt keys. Never reread a
 // previously verified batch on a scoped retry, and never trust a missing key.
 for(let i=0;i<missing.length;i+=20){
  check(isCurrent());const part=missing.slice(i,i+20),keys=part.map(r=>r.key);
  try{
   const data=await readExactDocuments(client,ownerId,keys,isCurrent);
   for(const receipt of part){
    try{const facts=await projectDailyReportFacts(data.filter(d=>d.document_key===receipt.key),{ownerId,today,manifest:[receipt]});
     check(isCurrent());verified.set(receipt.key,facts);
    }catch{check(isCurrent());}
   }
  }catch(error){if(error instanceof DocumentIdentityError)throw error;check(isCurrent());}
 }
 const result=manifest.flatMap(r=>verified.get(r.key)??[]);
 const unique=new Map();for(const f of result.sort((a,b)=>a.collectedAt.localeCompare(b.collectedAt))){const k=JSON.stringify([f.id,f.target,f.label,f.kind,f.values,f.unit,f.asOf,f.sourceDate,f.source,f.url]);if(!unique.has(k))unique.set(k,f);}
 check(isCurrent());
 const output={facts:[...unique.values()].map(f=>({...f,values:f.values.slice()})),failed:manifest.length-verified.size};
 if(output.failed)reportRetry.set(output,{ownerId,signature,checkedAt:+today,verified});
 return output;
}
export function contractReportFacts(facts){return facts.filter(f=>isContract(f.id));}
// Select explicitly latest known publication for each cell from the supplementary
// reports only. This is not a contract table edition and cannot change its coverage.
export function contractReportBand(facts){
 const byCell=new Map(),selected=new Map();
 for(const f of contractReportFacts(facts)){
  const key=f.id+'@'+f.target,group=byCell.get(key)||[];group.push(f);byCell.set(key,group);
 }
 for(const [key,group] of byCell){
  // Different providers or definitions are not replacement editions. The
  // original report list remains visible even if no common band can be chosen.
  if(new Set(group.map(f=>JSON.stringify([f.source,f.label,f.unit]))).size!==1)continue;
  const latest=group.reduce((d,f)=>f.sourceDate>d?f.sourceDate:d,'');
  const candidates=group.filter(f=>f.sourceDate===latest);
  // Same publication date can belong to different forecast/actual editions.
  // Even numerically identical ranges do not justify selecting arbitrary nature.
  if(new Set(candidates.map(f=>JSON.stringify([f.kind,f.dateKind,f.url,f.values]))).size!==1)continue;
  selected.set(key,candidates[0]);
 }
 return contractTable().map(row=>({...row,cells:row.cells.map(cell=>{
  const f=selected.get(cell.series+'@'+cell.quarter);
  if(!f||!['forecast-range','reported-range'].includes(f.kind))return cell;
  const [lower,upper]=f.values;
  return {...cell,lower,upper,midpoint:(lower+upper)/2,publicationKind:f.kind,forecast:f.kind==='forecast-range',referenceEdition:{source:f.source,sourceDate:f.sourceDate,dateKind:f.dateKind,url:f.url}};
 })}));
}
// Tracker records can be compared only with the exact same named definition,
// unit, nature and date/target; missing observation dates are not imputed.
export function compareDailyReportFact(tracker,stored){
 if(!tracker||!stored||!stored.asOf||tracker.asOf!==stored.asOf||
  ['id','target','label','kind','unit','source','sourceDate','dateKind'].some(k=>tracker[k]!==stored[k])||
  !Array.isArray(tracker.values)||!Array.isArray(stored.values)||!stored.values.length||tracker.values.length!==stored.values.length||!stored.values.every(Number.isFinite)||!tracker.values.every(Number.isFinite))return '기준/정의 대조 대기';
 return tracker.values.every((v,i)=>v===stored.values[i])?'값 일치':'값 차이';
}

export function dailyReportSupplementSummary(id,facts){
 const contracts=['contracts_table','contracts_band'].includes(id);
 const matched=contracts?contractReportFacts(facts):facts.filter(f=>f.id===id);
 if(!matched.length)return null;
 const last=matched.reduce((a,b)=>a.collectedAt>b.collectedAt?a:b);
 const coverage=contracts?contractCoverage(contractReportBand(matched)):null,publicCoverage=contracts?publicTableEvidence(matched).coverage:null;
 return '개별 보도 '+matched.length+'건 · 마지막 보관 '+last.collectedAt+(coverage?' · 보도 양쪽 범위 '+coverage.connected+'/'+coverage.expected+' (실적 보도 '+coverage.reported+' · 전망 '+coverage.forecast+')':'')+(publicCoverage?.connected?' · 공개 원천 발표표 '+publicCoverage.connected+'/11 (보고 '+publicCoverage.reported+' · E/F '+publicCoverage.forecast+')':'')+' · 정기 수집/공식 원표 별도';
}
