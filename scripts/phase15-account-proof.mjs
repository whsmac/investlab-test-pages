// Post-process private SQL results. Never runs SQL or contacts a provider.
// CLI JSON includes checkedOn, completedAt and results with {append,verify} per batch.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {accountFeeds,accountReceiptKey,validAccountReceipt} from '../src/market/phase15-account-receipts.mjs';
import {identityOf,validRecord,isoDay} from '../src/market/phase15-account-daily.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const check=x=>{if(!x)throw Error('daily-receipt-evidence');};
export const batchId=docs=>hash(JSON.stringify(docs));
const coord=r=>r.feed+'@'+r.last;
const keyOf=p=>'p15obs_'+p.feed+'_'+p.asOf.replaceAll('-','')+'_';
const kst=s=>new Date(Date.parse(s)+32400000).toISOString().slice(0,10);
export function dailyPlan(docs,seen,groupSize=25){
 check(Number.isSafeInteger(groupSize)&&groupSize>0&&groupSize<=50);
 const known=new Set(seen.map(r=>typeof r==='string'?r:r.document_key));
 const counts=new Map(),batches=[],review=new Set();
 for(const key of new Set([...known,...docs.map(d=>d.document_key)])){
  if(!key.startsWith('p15obs_'))continue;
  const prefix=key.slice(0,-24);
  counts.set(prefix,(counts.get(prefix)||0)+1);
 }
 for(let i=0;i<docs.length;i+=groupSize){
  const group=docs.slice(i,i+groupSize),items=[];
  for(const {document_key:key,payload:p} of group){
   if(p.format!=='P15_DAILY_2'||!accountFeeds.includes(p.feed))continue;
   const prefix=keyOf(p);
   check(validRecord(key,p)&&key===prefix+hash(identityOf(p)).slice(0,24));
   if(known.has(key))continue;
   if(p.state!=='observation'||counts.get(prefix)!==1){review.add(p.feed+'@'+p.asOf);continue;}
   const r={id:p.id,feed:p.feed,last:p.asOf,start:p.start??null,end:p.end,url:p.url,
    collectedAt:p.retrievedAt,receipt:p.receipt,kind:'보고'};
   r.key=accountReceiptKey(r);
   check(validAccountReceipt(r));items.push(r);
  }
  if(items.length)batches.push({index:i/groupSize,tag:batchId(group),size:group.length,items});
 }
 return {batches,review:[...review].sort()};
}
export function confirmDaily(plan,results,{checkedOn,completedAt}){
 check(isoDay(checkedOn)&&typeof completedAt==='string'&&isoDay(completedAt.slice(0,10))&&
  /^T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(completedAt.slice(10))&&kst(completedAt)===checkedOn&&
  Array.isArray(results)&&Array.isArray(plan?.batches)&&Array.isArray(plan.review));
 const issues=[],verified=[],excluded=new Set(plan.review),tags=new Set(),coords=new Set();
 for(const {index,tag,size,items} of plan.batches){
  check(Number.isSafeInteger(index)&&index>=0&&Number.isSafeInteger(size)&&size>0&&size<=50&&
    /^[0-9a-f]{64}$/.test(tag)&&!tags.has(tag)&&Array.isArray(items)&&items.length>0&&items.length<=size);
  tags.add(tag);
  for(const r of items){
   check(validAccountReceipt(r)&&!coords.has(coord(r)));
   coords.add(coord(r));
  }
  const matches=results.filter(x=>x?.append?.batch_id===tag||x?.verify?.batch_id===tag);
  const {append:a,verify:v}=matches[0]||{};
  if(matches.length!==1||a?.batch_id!==tag||v?.batch_id!==tag||a.owners!==1||v.owners!==1||
     a.added!==size||v.expected!==size||v.verified!==size||!Array.isArray(v.daily_review)||
     !Array.isArray(v.daily_proof)||v.daily_proof.length>size||!items.every(r=>v.daily_proof.filter(p=>
      Array.isArray(p)&&p.length===5&&p[0]===r.feed&&p[1]===r.last&&p[2]===r.url&&
      p[3]===r.collectedAt&&p[4]===r.receipt).length===1)||
     !v.daily_review.every(x=>typeof x==='string'&&accountFeeds.includes(x.split('@')[0])&&
       x.split('@').length===2&&isoDay(x.split('@')[1])&&
       (items.some(r=>coord(r)===x)||plan.review.includes(x)))){
   issues.push({index,reason:'readback-review'});continue;
  }
  for(const key of v.daily_review)excluded.add(key);
  for(const r of items){
   if(kst(r.collectedAt)!==checkedOn||Date.parse(r.collectedAt)>Date.parse(completedAt)){
    issues.push({index,reason:'retrieval-time-review'});continue;
   }
   verified.push(r);
  }
 }
 const receipts=verified.filter(r=>!excluded.has(coord(r))).sort((a,b)=>b.last.localeCompare(a.last)||a.key.localeCompare(b.key));
 // Candidates are grouped, not merged. A human/runner must not select one
 // source as a replacement for a different feed on the same indicator.
 return {receipts,review:[...excluded].sort(),issues};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const plan=JSON.parse(readFileSync(process.argv[2],'utf8'));
  const {results,checkedOn,completedAt}=JSON.parse(readFileSync(0,'utf8'));
  check(Date.parse(completedAt)<=Date.now());
  const out=confirmDaily(plan,results,{checkedOn,completedAt});
  console.log(JSON.stringify(out));
  if(out.issues.length)process.exitCode=2;
 }catch{console.error('Daily evidence is incomplete or inconsistent.');process.exitCode=1;}
}
