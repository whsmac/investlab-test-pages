// Exact original-payload readback contract shared by recovery and backlog retirement.
import {accountFeeds} from '../src/market/phase15-account-receipts.mjs';
const check=x=>{if(!x)throw Error('invalid-batch-recovery-evidence');};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function validateBatchReadback({docs,tag},readback){
 if(Array.isArray(readback)){check(readback.length===1);readback=readback[0];}
 check(readback?.batch_id===tag&&readback.owners===1&&readback.expected===docs.length&&
  Number.isSafeInteger(readback.verified)&&readback.verified>=0&&readback.verified<=docs.length&&
  Array.isArray(readback.recovery_items)&&readback.recovery_items.length===docs.length);
 const byKey=new Map(docs.map(d=>[d.document_key,d])),rows=new Map();
 for(const r of readback.recovery_items){
  check(exact(r,['key','status','coordinateConflict'])&&byKey.has(r.key)&&!rows.has(r.key)&&
   ['exact','absent','conflict'].includes(r.status)&&typeof r.coordinateConflict==='boolean');
  const p=byKey.get(r.key).payload;
  check(p.format==='P15_DAILY_2'||r.coordinateConflict===false);
  if(p.format==='P15_DAILY_2'&&p.state==='revision')check(r.coordinateConflict===true);
  rows.set(r.key,r);
 }
 check([...rows.values()].filter(r=>r.status==='exact').length===readback.verified);
 // Cross-check the existing exact daily proof and conflict projections. A
 // selectively copied or internally inconsistent readback is not sufficient.
 const sorted=x=>JSON.stringify([...new Set(x)].sort());
 const expectedDaily=docs.filter(d=>accountFeeds.includes(d.payload.feed)&&rows.get(d.document_key).coordinateConflict).map(d=>d.payload.feed+'@'+d.payload.asOf);
 const expectedYahoo=docs.filter(d=>d.payload.feed==='yvix'&&rows.get(d.document_key).coordinateConflict).map(d=>d.payload.asOf);
 const expectedProof=docs.filter(d=>accountFeeds.includes(d.payload.feed)&&d.payload.state==='observation'&&rows.get(d.document_key).status==='exact')
  .map(({payload:p})=>JSON.stringify([p.feed,p.asOf,p.url,p.retrievedAt,p.receipt]));
 check(Array.isArray(readback.daily_review)&&Array.isArray(readback.yahoo_review_days)&&Array.isArray(readback.daily_proof)&&
  readback.daily_review.length===new Set(readback.daily_review).size&&readback.yahoo_review_days.length===new Set(readback.yahoo_review_days).size&&
  sorted(readback.daily_review)===sorted(expectedDaily)&&sorted(readback.yahoo_review_days)===sorted(expectedYahoo)&&
  readback.daily_proof.length===expectedProof.length&&JSON.stringify(readback.daily_proof.map(x=>JSON.stringify(x)).sort())===JSON.stringify(expectedProof.sort()));
 return rows;
}
export function normalizeRunReadbacks(raw){
 check(Array.isArray(raw));
 if(raw.every(r=>r&&typeof r.batch_id==='string'))return raw;
 check(raw.every(r=>exact(r,['readbacks'])&&Array.isArray(r.readbacks)&&r.readbacks.every(b=>b&&typeof b.batch_id==='string')));
 return raw.flatMap(r=>r.readbacks);
}
