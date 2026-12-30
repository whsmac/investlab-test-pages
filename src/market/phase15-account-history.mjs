import {btcTrailingUnconfirmedDates} from './phase15-btc-farside-audit.mjs';
import {quantityIdentity,validQuantity} from './phase15-inventory-quantity.mjs';
import {contractIdentity,validContract} from './phase15-contract-release.mjs';
import {researchIdentity,validResearch,inventoryIdentity,validInventory} from './phase15-account-inventory.mjs';
import {isLta,ltaIdentity,validLtaRecord} from './phase15-hbm-freshness.mjs';
async function sha(text){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
import {previewIdentity,validPreview} from './phase15-annual-preview.mjs';
import {readPage,retryable,manualHttpFailure,readIdentity,errorStatus} from './phase15-account-read.mjs';
import {boundaryReceipts,validRecord,identityOf} from './phase15-account-daily.mjs';
import {decodeWeek,weeklySummaries} from './phase15-account-weekly.mjs';
import {decodeReport} from './phase15-account-fsr.mjs';
import {decodeGpu} from './phase15-account-gpu.mjs';
import {decodePair,pairedSeries} from './phase15-account-pairs.mjs';
const keys=Array.from({length:30},(_,i)=>'phase15_history_b197_'+i);
const check=x=>{if(!x)throw Error('계정 이력 확인 실패')};
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
// A typed failure can only be produced by the transport after its bounded retry.
// Incomplete, foreign and corrupted archive data still fail the whole base read.
export class HistoryTransportError extends Error{}
export class HistoryIdentityError extends Error{constructor(){super('계정 이력 소유자 또는 모듈 확인 실패');}}
const identityCheck=x=>{if(!x)throw new HistoryIdentityError();};
export class HistoryAccessError extends HistoryTransportError{constructor(){super('archive-access');this.manualOnly=true;}}
// Same-owner archive integrity problems are not temporary transport failures.
// No unverified archive pieces survive; independent validated releases can remain.
export class HistoryFormatError extends HistoryTransportError{constructor(){super('계정 이력 형식 확인 실패');this.manualOnly=true;}}
const archiveCheck=x=>{if(!x)throw new HistoryFormatError();};
// A retry token is local to one pending restore. It holds only bounded pieces of
// the pinned, immutable archive. Release pages can change and are never cached here.
const incomplete=new WeakMap();
export async function readAccountHistory(client,current,expectedOwner,token){
 async function identity(){
  check(current());
  const {data,error}=await readIdentity(client,current);
  check(current());identityCheck(!error&&data?.user?.id&&!data.user.is_anonymous);
  return data.user.id;
 }
 const owner=await identity();
 if(expectedOwner!==undefined)identityCheck(owner===expectedOwner);
 const prior=token&&incomplete.get(token);
 if(prior)identityCheck(prior.owner===owner);
 const parts=prior?.parts||new Map();
 if(token)incomplete.delete(token);
 function transport(manualOnly=false){
  check(current());
  if(token)incomplete.set(token,{owner,parts});
  if(manualOnly)throw new HistoryAccessError();
  throw new HistoryTransportError('archive-transport');
 }
 // Keep each response small and retry only a transient failed slice.
 for(let start=0;start<keys.length;start+=10){
  const part=keys.slice(start,start+10);
  let missing=part.filter(k=>!parts.has(k));
  // A server cap can be below half the slice. Each partial response must make
  // progress. At most one extra call is allowed after an empty first response.
  for(let attempt=0;missing.length;attempt++){
   const get=()=>client.from('investlab_phase2_documents').select('user_id,module,document_key,revision,payload')
    .eq('user_id',owner).eq('module','research_reference').in('document_key',missing).limit(missing.length+1);
   const out=await readPage(get,current).catch(async e=>{
    if(current()&&e instanceof TypeError&&retryable(errorStatus(e)??0))transport();
    if(current()&&e instanceof TypeError&&manualHttpFailure(errorStatus(e))){identityCheck(await identity()===owner);transport(true);}
    throw e;
   });
   if(current()&&out.error&&retryable(errorStatus(out)))transport();
   if(current()&&out.error&&manualHttpFailure(errorStatus(out))){identityCheck(await identity()===owner);transport(true);}
   check(current()&&!out.error);
   archiveCheck(Array.isArray(out.data)&&out.data.length<=missing.length);
   archiveCheck(attempt===0||out.data.length>0);
   const left=new Set(missing);
   for(const r of out.data){
    identityCheck(r?.user_id===owner&&r.module==='research_reference');
    archiveCheck(r.revision===1&&left.delete(r.document_key));
    const body=r.payload?.body;
    archiveCheck(typeof body==='string'&&body.length>0&&body.length<=60000);
    parts.set(r.document_key,body);
   }
   missing=[...left];
   if(missing.length)identityCheck(await identity()===owner);
  }
  archiveCheck(missing.length===0);
 }
 check(current());
 archiveCheck(parts.size===keys.length);
 let files;
 try{
  const raw=bytes(keys.map(k=>parts.get(k)).join(''));
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('');
  archiveCheck(digest==='23b4f15d32d3abf21aea67d3c9c11902fe97f013d99a3195f60f3e81eac979f4');
  files=await Promise.all(JSON.parse(new TextDecoder().decode(raw)).map(async({name,data})=>{
   const stream=new Blob([bytes(data)]).stream().pipeThrough(new DecompressionStream('gzip'));
   return new File([await new Response(stream).arrayBuffer()],name);
  }));
  archiveCheck(files.length===41);
 }catch{check(current());throw new HistoryFormatError();}
 check(current());identityCheck(await identity()===owner);
 return files;
}

import {LOCAL_FILE_PLAN} from './phase15-local-file-plan.mjs';
import {validDay} from './phase15-model.mjs';
export function decodeRelease(d,owner){
 const p=d?.payload;
 check(d?.user_id===owner&&d.module==='research_reference'&&d.revision===1&&/^p15release[0-9]{8}_[a-zA-Z0-9_-]{1,60}$/.test(d.document_key));
 check(p?.format==='P15_RELEASE_1'&&validDay(p.asOf)&&validDay(p.published)&&p.published.replaceAll('-','')===d.document_key.slice(10,18));
 check(LOCAL_FILE_PLAN.some(f=>f.name===p.file&&f.ids.includes(p.id))&&['관측','보고','추정','전망'].includes(p.kind));
 // A realized observation cannot be dated after the report that records it.
 // Future target dates in forecasts remain separate; do not reinterpret them.
 check(p.kind!=='관측'||p.asOf<=p.published);
 check(['series','unit','url'].every(k=>typeof p[k]==='string'&&p[k].trim()&&p[k].length<=500)&&new URL(p.url).protocol==='https:'&&!new URL(p.url).username&&!new URL(p.url).password&&Number.isFinite(p.value));
 return p;
}
class ReleasePageFormatError extends Error{constructor(){super('계정 추가 기록 페이지 확인 실패');}}
const pageCheck=x=>{if(!x)throw new ReleasePageFormatError();};
const releasePrefixes=new WeakMap();
export const restoredReleasePrefix=row=>releasePrefixes.get(row);
export const RELEASE_PREFIXES=Object.freeze(['p15release','p15obs','p15week','p15fsr','p15gpu','p15pair','p15inventory']);
export async function readReleases(client,current,{onInvalid=()=>{},now=Date.now(),expectedOwner,onUnavailable,only}={}){
 const user=async()=>{check(current());const r=await readIdentity(client,current);check(current());identityCheck(!r.error&&r.data?.user?.id&&!r.data.user.is_anonymous);return r.data.user.id};
 const owner=await user(),rows=[],seen=new Set(),weeks=[],pairs=[];
 if(expectedOwner!==undefined)identityCheck(owner===expectedOwner);
 const today=new Date(Number(now)+9*3600000).toISOString().slice(0,10);
 for(const prefix of RELEASE_PREFIXES){
  if(only&&!only.includes(prefix))continue;
  const rollback=[rows.length,weeks.length,pairs.length],reject=onInvalid;
  let bad=0;
  let before=null,remaining=null,unknownTotal=false;
  try{for(;;){
   const get=()=>{
    let query=client.from('investlab_phase2_documents').select('user_id,module,document_key,revision,payload',{count:'exact'})
    .eq('user_id',owner).eq('module','research_reference').like('document_key',prefix+'%');
    if(before)query=query.lt('document_key',before);
    return query.order('document_key',{ascending:false}).range(0,199);
   };
   const page=await readPage(get,current).catch(error=>{
    if(!(error instanceof TypeError))throw error;
    return {error,status:errorStatus(error)??0};
   });
   const {data,error,count}=page;
   // Never use a prefix's first page if its tail was lost. It can contain revisions.
   const status=errorStatus(page),transient=retryable(status),denied=manualHttpFailure(status);
   if(current()&&error&&onUnavailable&&(transient||denied)){
    identityCheck(await user()===owner);check(current());
    [rows.length,weeks.length,pairs.length]=rollback;
    bad=0;onUnavailable(prefix,{manualOnly:denied,httpStatus:status});
    break;
   }
   check(!error&&current());
   pageCheck(Array.isArray(data)&&data.length<=200);
   // A successful short response may still have a following page under an API row cap.
   // PostgREST can return a null count when the Content-Range total is
   // unavailable. Even a one-row page may be capped before a correction.
   if(count==null)unknownTotal=true;
   if(count!=null){
    pageCheck(Number.isSafeInteger(count)&&count>=data.length&&(remaining===null||count===remaining));
    remaining=count;
   }
   if(remaining!==null){
    pageCheck(data.length<=remaining&&(remaining===0||data.length>0));
    remaining-=data.length;
   }
   for(const d of data){
    check(current());
    identityCheck(d?.user_id===owner&&d.module==='research_reference');
    pageCheck(typeof d.document_key==='string'&&d.document_key.startsWith(prefix)&&!seen.has(d.document_key));
    seen.add(d.document_key);
    try{
     if(prefix==='p15inventory'){
      const p=d.payload;
      check(d.revision===1&&Date.parse(p.retrievedAt)<=now);
      if(d.document_key.startsWith('p15inventory_qty_'))check(validQuantity(d.document_key,p,await sha(quantityIdentity(p))));
      else if(p.format==='P15_INVENTORY_RESEARCH_1')check(validResearch(d.document_key,p,await sha(researchIdentity(p))));
      else check(validInventory(d.document_key,p,await sha(inventoryIdentity(p))));
      rows.push(p);
     }
     else if(prefix==='p15pair')pairs.push(await decodePair(d,now));
     else if(prefix==='p15gpu')rows.push(await decodeGpu(d,now));
     else if(prefix==='p15fsr')rows.push(await decodeReport(d,now));
     else if(prefix==='p15week')weeks.push(await decodeWeek(d,now));
     else if(prefix==='p15release'&&/^p15release[0-9]{8}_fs/.test(d.document_key)){
      const p=d.payload;
      check(d.revision===1&&validPreview(d.document_key,p,await sha(p.url),await sha(previewIdentity(p)))&&Date.parse(p.retrievedAt)<=now);
      rows.push(p);
     }
     else if(prefix==='p15release'&&/^p15release[0-9]{8}_tf/.test(d.document_key)){
      const p=d.payload;
      check(d.revision===1&&validContract(d.document_key,p,await sha(contractIdentity(p)))&&Date.parse(p.retrievedAt)<=now);
      rows.push(p);
     }
     else if(prefix==='p15release'){
      const p=decodeRelease(d,owner);
      check(!p.feed&&!p.weekly&&!p.fsr&&!p.gpu&&!p.pair&&p.published<=today);
      if(isLta(d.document_key,p)){
       check(validLtaRecord(d.document_key,p,await sha(ltaIdentity(p)))&&Date.parse(p.retrievedAt)<=now);
      }
      rows.push(p);
     }
     else{
      check(!d.payload?.weekly&&!d.payload?.fsr&&!d.payload?.gpu&&!d.payload?.pair&&d.revision===1&&validRecord(d.document_key,d.payload)&&Date.parse(d.payload.retrievedAt)<=now&&(!d.payload.comparedAt||Date.parse(d.payload.comparedAt)<=now));
      check(d.document_key.endsWith('_'+(await sha(identityOf(d.payload))).slice(0,24)));
      const {feed,asOf,value,state}=d.payload;
      if(state==='revision')check(await sha(JSON.stringify([feed,asOf,value]))!==boundaryReceipts[feed]);
      rows.push(d.payload);
     }
    }catch{bad++;}
   }
   if(remaining===null?(unknownTotal?data.length===0:data.length<200):remaining===0)break;
   before=data.at(-1).document_key;
  }}catch(error){
   // No prefix rows survive a broken page chain. Other successfully validated
   // prefixes can still be returned after the final owner check.
   if(!(error instanceof ReleasePageFormatError)||!onUnavailable||!current())throw error;
   identityCheck(await user()===owner);check(current());
   [rows.length,weeks.length,pairs.length]=rollback;bad=0;
   onUnavailable(prefix,{manualOnly:true,httpStatus:null,reason:'page-format'});
  }
  for(const r of rows.slice(rollback[0]))releasePrefixes.set(r,prefix);
  for(let i=0;i<bad;i++)reject(prefix);
 }
 identityCheck(await user()===owner);check(current());
 const weekRows=weeklySummaries(weeks),pairRows=pairedSeries(pairs);
 for(const r of weekRows)releasePrefixes.set(r,'p15week');
 for(const r of pairRows)releasePrefixes.set(r,'p15pair');
 const result=reconcileReleases([...rows,...weekRows,...pairRows]);
 for(const r of result)if(r.feed&&r.format==='P15_DAILY_2')restoredDaily.add(Object.freeze(r));
 return result;
}
const restoredDaily=new WeakSet();
export const isRestoredDaily=r=>restoredDaily.has(r);
export const isRestoredYahooVix=r=>isRestoredDaily(r)&&r.feed==='yvix';
export function reconcileReleases(rows){
 const groups=new Map(),out=[];
 for(const r of rows){
  if(!r.feed){out.push(r);continue;}
  const key=r.feed+'|'+r.asOf;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r);
 }
 for(const g of groups.values()){
  const conflict=new Set(g.map(r=>r.value)).size>1;
  if(conflict){for(const r of g){const copy={...r,state:'revision'},prefix=releasePrefixes.get(r);if(prefix)releasePrefixes.set(copy,prefix);out.push(copy);}continue;}
  out.push(g.find(r=>r.state==='matched')||g[0]);
 }
 // Apply the same pending-tail rule to earlier account writes. A conflict
 // cannot itself certify the zero that preceded it. Retain all revision rows.
 const btc=out.filter(r=>r.feed==='btc'&&r.state==='observation')
  .map(r=>({date:r.asOf,value:r.value})).sort((a,b)=>a.date.localeCompare(b.date));
 const pending=new Set(btcTrailingUnconfirmedDates(btc));
 return out.filter(r=>r.feed!=='btc'||r.state!=='observation'||!pending.has(r.asOf))
  .sort((a,b)=>(b.published||b.asOf).localeCompare(a.published||a.asOf));
}
export function hasAccountSession(scope,key){
 try{return Boolean(JSON.parse(scope.localStorage.getItem(key)||'null')?.access_token)}catch{return false}
}
export function observationGroups(rows){
 const groups=new Map();
 for(const r of rows.flatMap(r=>r.weekly||[r])){
  if(r.kind!=='관측'||r.feed||r.pair)continue;
  const key=JSON.stringify([r.id,r.file,r.series,r.unit,new URL(r.url).hostname]);
  if(!groups.has(key))groups.set(key,new Map());
  const g=groups.get(key);
  if(!g.has(r.asOf))g.set(r.asOf,r);
  else if(g.get(r.asOf)?.value!==r.value)g.set(r.asOf,null);
 }
 return [...groups.values()].filter(g=>g.size>1&&![...g.values()].includes(null)).map(g=>[...g.values()].sort((a,b)=>a.asOf.localeCompare(b.asOf)));
}
