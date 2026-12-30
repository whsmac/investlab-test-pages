import {readExactDocuments,readIdentity,errorStatus,DocumentIdentityError} from './phase15-account-read.mjs';
import {readDailyReportFacts} from './phase15-daily-report-facts.mjs';
import {inheritCuratedEvidence} from './phase15-limited-source.mjs';
import {inheritTrackerFact} from './phase15-tracker-facts.mjs';
import {TRACKER_FACT_RECEIPTS} from './phase15-tracker-fact-receipts.mjs';
import {CURATED_REPORT_RECEIPTS} from './phase15-curated-report-receipts.mjs';
// Read-only projection of exact, already stored, owner-scoped research_reference documents.
// Source shape from phase2-private-source-snapshot.mjs @7f086949. No fresh collection,
// raw-source validation, writes, public publishing, credentials or permission adjustment.
import {projectOfficialGap,RECURRING_PRIVATE_IDS} from './phase15-official-gap.mjs';
import {RECURRING_RECEIPTS} from './phase15-recurring-receipts.mjs';
import {OFFICIAL_GAP_KEYS} from './phase15-official-gap-keys.mjs';
export {ALL_PRIVATE_IDS} from './phase15-official-gap.mjs';
import {ARCHIVE_KEYS} from './phase15-private-archive-keys.mjs';
import {byId} from './phase15-registry.mjs';
import {validDay} from './phase15-model.mjs';
import {readBoardM2ForOwner} from './phase15-private-m2.mjs';
export const PRIVATE_ARCHIVE_IDS=Object.freeze(['fed_assets','bank_reserves','tga','us2y']);
const DAY=86400000,ms=d=>Date.parse(d+'T00:00:00Z');
const fail=()=>Error('본인 보관 자료의 범위·판본·접근 상태 확인 실패');
const check=ok=>{if(!ok)throw fail();};
const validUser=u=>typeof u?.id==='string'&&u.id.length>0&&u.is_anonymous!==true;
const FED='https://www.federalreserve.gov/releases/h41/';
const TREASURY='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve';
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const nominal=['observationDate','1 Mo','1.5 Month','2 Mo','3 Mo','4 Mo','6 Mo','1 Yr','2 Yr','3 Yr','5 Yr','7 Yr','10 Yr','20 Yr','30 Yr'];
const historical=nominal.filter(v=>v!=='1.5 Month');
const scalar=v=>typeof v==='string'&&/^-?\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(Number(v));
const stamp=x=>x===null||typeof x==='string'&&validDay(x.slice(0,10))&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(x)&&Number.isFinite(Date.parse(x));
// Date/value projection from known immutable document identities; not a proof of calendar completeness.
export function projectPrivateArchive(id,docs,{ownerId,today=new Date(),allowMissingPartitions=false}={}){
 const expected=ARCHIVE_KEYS.filter(x=>x.id===id),treasury=id==='us2y';
 check(expected.length&&typeof ownerId==='string'&&ownerId.length>0&&Array.isArray(docs)&&docs.length>0&&docs.length<=expected.length&&(allowMissingPartitions||docs.length===expected.length)&&Number.isFinite(today.getTime()));
 const seen=new Map(),rows=[],missingPartitions=[];let missing=0,pendingGap=false,previousDate=null,previousObserved=null,gapCount=0;
 const todayDate=today.toISOString().slice(0,10);
 for(const key of expected){
  const matches=docs.filter(d=>d?.document_key===key.key);
  if(!matches.length&&allowMissingPartitions){missingPartitions.push({start:key.first,end:key.last});pendingGap=true;continue;}
  check(matches.length===1);
  const d=matches[0],p=d.payload;
  check(d.user_id===ownerId&&d.module==='research_reference'&&d.revision===key.revision&&p?.format==='INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1'&&p.scope==='private-descriptive-only'&&p.seriesId===key.series&&p.sourceSha256===key.sha&&p.historicalPointInTimeEligible===false&&p.modelEligible===false);
  check(p.sourceProvider===(treasury?'U.S. Department of the Treasury':'Federal Reserve Board')&&p.sourceUrl===(treasury?TREASURY:FED)&&p.rightsUrl===(treasury?'https://www.copyright.gov/title17/92chap1.html':'https://www.federalreserve.gov/disclaimer.htm')&&p.unit===(treasury?'percent':'USD millions')&&p.frequency===(treasury?'daily':'weekly'));
  check(['publishedAt','verifiedAvailableAt','collectedAt'].every(k=>Object.hasOwn(p,k)&&stamp(p[k]))&&typeof p.rightsBasis==='string'&&p.rightsBasis.trim()&&typeof p.vintageClass==='string'&&p.vintageClass.trim());
  const hist=treasury&&p.missingPolicy==='original-empty-string-to-null';
  const fields=treasury?(hist?historical:nominal):['observationPeriod','rawValue'];
  check(same(p.rowFields,fields)&&Array.isArray(p.rows)&&p.rows.length===key.count&&p.rows[0]?.[0]===key.first&&p.rows.at(-1)?.[0]===key.last);
  if(hist)check(p.partitionFirst===key.first&&p.partitionLast===key.last);
  if(treasury&&!hist)check(p.missingPolicy===undefined);
  const target=treasury?fields.indexOf('2 Yr'):1;
  for(const r of p.rows){
   check(Array.isArray(r)&&r.length===fields.length&&validDay(r[0])&&r[0]<=todayDate&&(!previousDate||r[0]>previousDate));
   const date=r[0],v=r[target];previousDate=date;
   check(treasury||new Date(date+'T00:00:00Z').getUTCDay()===3);
   if(v===null){check(treasury&&hist);missing++;pendingGap=true;continue;}
   check(scalar(v)&&(treasury?Number(v)>-100&&Number(v)<100:Number(v)>0));
   // Never connect across a missing stored value or an unobserved interval >7 days.
   const breakBefore=!!previousObserved&&(pendingGap||ms(date)-ms(previousObserved)>7*DAY);
   if(breakBefore)gapCount++;
   rows.push({date,value:Number(v),source:p.sourceProvider,sourceUrl:p.sourceUrl,version:key.key,publishedAt:p.publishedAt,collectedAt:p.collectedAt,breakBefore});
   previousObserved=date;pendingGap=false;
  }
  seen.set(key.key,true);
 }
 check(seen.size===docs.length&&seen.size+missingPartitions.length===expected.length&&rows.length>0);
 const latest=rows.at(-1),def=byId.get(id),age=(ms(todayDate)-ms(latest.date))/DAY;
 // Not a verified collection or publication schedule. Age is explicitly observation age.
 const partial=missingPartitions.length>0,delayed=age>(treasury?7:14)||pendingGap,detail='본인 보관본 전용 · '+(treasury?'명목 2 Yr 열만 · 2024~2025 명목 기록 공백':'H.4.1 수요일 잔액')+' · 최초 가용시각·시장 달력 완전성 미확인 · 공유/모델 사용 금지'+(missing?' · 대상 열 결측 '+missing+'개':'')+(delayed?' · 최근 관측 지연 또는 결측':'')+(partial?' · 보관 문서 일부 미복원 '+missingPartitions.length+'/'+expected.length+' · 마지막 복원 관측값(최신 확인 아님)':'');
 return {...def,rows,private:true,datePrecision:'day',status:partial?'부분 자료':delayed?'지연':'정상',detail,archiveCoverage:{complete:!partial,expected:expected.length,restored:seen.size,missing:missingPartitions},lastAsOf:latest.date,version:latest.version,sourcePublishedOn:null,collectedAt:latest.collectedAt,lastSuccessAt:null,estimated:false,modelEligible:false,missing,gapCount,
  binding:{route:'private-research-reference-existing',source:latest.source,sourceUrl:latest.sourceUrl}};
}
// Exact immutable receipts, bounded requests. A missing/invalid later batch must not erase
// independently verified earlier editions. Stop at the first missing dependency; never
// skip a revision chain link or display unverified newer observations.
const officialRetry=new WeakMap();
export async function readOfficialReceiptArchive(client,id,{ownerId,today,isCurrent=()=>true,base=null,publicPolicy=null,manifest,resume=null}={}){
 check(client&&typeof ownerId==='string'&&ownerId&&Array.isArray(manifest)&&manifest.length&&isCurrent());
 const allKeys=manifest.filter(k=>k.id===id),keys=allKeys.map(k=>k.key);
 check(allKeys.length===manifest.length&&new Set(keys).size===keys.length&&keys.every(k=>typeof k==='string'&&k.length>0));
 const curated=allKeys.every(k=>k.curatedReport===true);
 const originals=curated?[]:allKeys.filter(k=>!k.recurring);
 const future=allKeys.filter(k=>k.recurring||curated).sort((a,b)=>Date.parse(a.collectedAt)-Date.parse(b.collectedAt)||(curated?a.first.localeCompare(b.first):0)||a.key.localeCompare(b.key));
 // A new dual-series BLS baseline must restore NSA and SA together.
 const baselineVariants=id==='ppi_core'?['NSA','SA']:null;
 const firstComplete=baselineVariants?Math.max(...baselineVariants.map(v=>future.findIndex(k=>k.variant===v)))+1:1;
 const stable=originals.length?originals:future.splice(0,Math.max(1,firstComplete));
 const signature=JSON.stringify(manifest),prior=resume&&officialRetry.get(resume);
 if(resume)check(prior&&prior.ownerId===ownerId&&prior.id===id&&prior.signature===signature&&prior.publicPolicy===publicPolicy&&+today>=prior.checkedAt);
 const received=prior?prior.received.slice():[],verified=prior?prior.verified.slice():[];let item=null;
 if(prior){
  check(verified.length>=stable.length&&verified.length<=stable.length+future.length&&verified.every((r,i)=>r.key===[...stable,...future][i].key));
  item=await projectOfficialGap(id,received,{ownerId,today,base,publicPolicy,manifest:verified});check(isCurrent());
 }
 const remember=output=>{
  if(output.archiveCoverage?.complete===false&&verified.length)officialRetry.set(output,{ownerId,id,signature,publicPolicy,checkedAt:+today,received:received.slice(),verified:verified.slice()});
  return output;
 };
 async function exactBatch(part){
  check(isCurrent());
  const requested=part.map(k=>k.key);
  const data=await readExactDocuments(client,ownerId,requested,isCurrent);

  const byKey=new Map(data.map(d=>[d.document_key,d]));
  return part.map(k=>byKey.get(k.key)||null);
 }
 async function verify(part,docs){
  const candidate=await projectOfficialGap(id,[...received,...docs],{ownerId,today,base,publicPolicy,manifest:[...verified,...part]});
  check(isCurrent());received.push(...docs);verified.push(...part);item=candidate;
 }
 try{
  // Initial BLS NSA/SA and old multi-partition sets are one required baseline.
  if(!verified.length){
   const initial=[];
   for(let i=0;i<stable.length;i+=20){const part=stable.slice(i,i+20),docs=await exactBatch(part);check(docs.every(Boolean));initial.push(...docs);}
   await verify(stable,initial);
  }
  for(let i=verified.length-stable.length;i<future.length;i+=20){
   const part=future.slice(i,i+20),docs=await exactBatch(part),gap=docs.indexOf(null);
   const available=gap<0?part.length:gap;
   if(available){
    try{await verify(part.slice(0,available),docs.slice(0,available));}
    catch(error){
     check(isCurrent());
     // A fully returned batch may contain a broken later edition. Keep the
     // verified prefix, but never skip the first invalid dependency. Only
     // re-project the already returned bytes; no additional account query.
     // The mandatory baseline above remains atomic.
     for(let j=0;j<available;j++)await verify([part[j]],[docs[j]]);
     throw error;
    }
   }
   if(gap>=0)throw fail();
  }
  return remember(item);
 }catch(error){
  if(error instanceof DocumentIdentityError)throw error;
  check(isCurrent());const fallback=item||base;check(fallback);
  return remember(inheritCuratedEvidence(fallback,inheritTrackerFact(fallback,{...fallback,status:'부분 자료',detail:fallback.detail+' · 추가 보관판 미복원 '+(allKeys.length-verified.length)+'/'+allKeys.length+' · 마지막 검증된 복원본(최신 확인 아님)',archiveCoverage:{...fallback.archiveCoverage,complete:false,officialExpected:allKeys.length,officialRestored:verified.length}})));
 }
}
// Only the fixed 12 identities, no broad document scan. Each indicator failure is isolated;
// no part may escape if actor/consent/cancellation changes at the final boundary.
const archiveRetry=new WeakMap(),basePartRetry=new WeakMap(),revokedArchiveTokens=new WeakSet();
// A confirmed access denial is also a session boundary, even if an adapter
// attached an old user object. A transport error is not an identity decision.
const lostIdentity=(r,owner)=>r.error?[401,403].includes(errorStatus(r)):!validUser(r.data?.user)||r.data.user.id!==owner;
export async function readPrivateArchive(client,{isCurrent=()=>true,consent=false,today=new Date(),includeM2=false,includeOfficial=false,publicPolicy=null,resume=null}={}){
 check(client&&consent&&isCurrent());
 const prior=resume&&archiveRetry.get(resume),token=prior?.token||{};
 const active=isCurrent;isCurrent=()=>active()&&!revokedArchiveTokens.has(token);
 const rethrowScope=error=>{if(error instanceof DocumentIdentityError){revokedArchiveTokens.add(token);throw error;}};
 if(resume)check(prior&&!revokedArchiveTokens.has(token));
 const first=await readIdentity(client,isCurrent),u=first.data?.user;
 if(lostIdentity(first,prior?.owner??u?.id)){revokedArchiveTokens.add(token);throw new DocumentIdentityError();}
 check(!first.error&&validUser(u)&&isCurrent());
 const owner=u.id;
 if(resume)check(!revokedArchiveTokens.has(token)&&prior.owner===owner&&prior.includeM2===includeM2&&prior.includeOfficial===includeOfficial&&prior.publicPolicy===publicPolicy&&+today>=prior.checkedAt);
 const targets=prior?new Set(prior.targets):null;
 const wanted=id=>!targets||targets.has(id);
 const items=prior?new Map(prior.items):new Map(),baseItems=prior?new Map(prior.baseItems):new Map(),failed=[];
 if(targets)for(const id of targets)items.delete(id);
 if(includeM2&&wanted('m2')){try{items.set('m2',await readBoardM2ForOwner(client,{ownerId:owner,today,isCurrent,resume:prior?.items.get('m2')??null}));}catch(error){rethrowScope(error);check(isCurrent());failed.push('m2');}}
 for(const id of PRIVATE_ARCHIVE_IDS.filter(wanted)){
  check(isCurrent());
  const keys=ARCHIVE_KEYS.filter(k=>k.id===id).map(k=>k.key);
  const existingBase=baseItems.get(id);
  if(existingBase?.archiveCoverage?.complete){items.set(id,existingBase);continue;}
  baseItems.delete(id);
  const cached=existingBase&&basePartRetry.get(existingBase);
  if(cached)check(cached.owner===owner&&cached.id===id&&+today>=cached.checkedAt);
  try{
   const known=cached?.docs??[],seen=new Set(known.map(d=>d.document_key));
   const requested=keys.filter(k=>!seen.has(k));
   check(requested.length>0);
   const data=[...known,...await readExactDocuments(client,owner,requested,isCurrent)];
   const base=projectPrivateArchive(id,data,{ownerId:owner,today,allowMissingPartitions:true});items.set(id,base);baseItems.set(id,base);
   if(!base.archiveCoverage.complete)basePartRetry.set(base,{owner,id,checkedAt:+today,docs:data});
  }catch(error){rethrowScope(error);check(isCurrent());failed.push(id);if(cached){items.set(id,existingBase);baseItems.set(id,existingBase);}}
 }
 if(includeOfficial){
  // Each indicator retains its own ordered revision chain. Commit the results
  // in registry order, independent of request completion order.
  const ids=[...RECURRING_PRIVATE_IDS].filter(wanted);
  for(let i=0;i<ids.length;i+=3){
   check(isCurrent());
   const batch=await Promise.all(ids.slice(i,i+3).map(async id=>{
    const manifest=[...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS,...CURATED_REPORT_RECEIPTS,...TRACKER_FACT_RECEIPTS].filter(k=>k.id===id);
    try{
     const previousItem=prior?.items.get(id);
     const item=await readOfficialReceiptArchive(client,id,{ownerId:owner,today,isCurrent,base:items.get(id),publicPolicy,manifest,resume:officialRetry.has(previousItem)?previousItem:null});
     return {id,item};
    }catch(error){rethrowScope(error);check(isCurrent());return {id};}
   }));
   check(isCurrent());
   for(const {id,item} of batch){
    if(!item){if(!failed.includes(id))failed.push(id);continue;}
    items.set(id,item);
    const failedIndex=failed.indexOf(id);if(failedIndex>=0)failed.splice(failedIndex,1);
   }
  }
 }
 const supplemental=includeOfficial?(prior&&!prior.supplemental.failed?prior.supplemental:await readDailyReportFacts(client,{ownerId:owner,today,isCurrent,resume:prior?.supplemental??null}).catch(error=>{rethrowScope(error);throw error;})):{facts:[],failed:0};
 const after=await readIdentity(client,isCurrent);
 if(lostIdentity(after,owner)){revokedArchiveTokens.add(token);throw new DocumentIdentityError();}
 check(!after.error&&validUser(after.data?.user)&&after.data.user.id===owner&&isCurrent()&&!revokedArchiveTokens.has(token));
 const partial=[...items].filter(([,item])=>item.archiveCoverage?.complete===false).map(([id])=>id);
 const result={items,failed,supplemental,partial};
 if(failed.length||partial.length||supplemental.failed)archiveRetry.set(result,{owner,token,includeM2,includeOfficial,publicPolicy,checkedAt:+today,items:new Map(items),baseItems:new Map(baseItems),targets:[...new Set([...failed,...partial])],supplemental});
 return result;
}

