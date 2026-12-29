import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {creditBoundary,collectCredit,creditHandoffs} from '../scripts/phase15-credit-median.mjs';
import {IRATES_CDX_METHOD as page,IRATES_CDX_SOURCE as series} from '../src/market/phase15-irates-cdx-policy.mjs';
import {beginReviewStateStore} from '../scripts/phase15-review-state-store.mjs';
import {sharedResponseLoader} from '../scripts/phase15-shared-response.mjs';
import {guardedLoader,scheduledSourceGate} from '../scripts/phase15-source-gate.mjs';
import {internalRetryCurrent} from '../scripts/phase15-lane-retry.mjs';
import {usableTerminalRetryRecord} from '../scripts/phase15-terminal-retry.mjs';
const now=new Date('2026-12-30T15:00:00.000Z'),at=now.toISOString();
function sample(next=false){
 const idx={};for(const [name,model,bp] of [['CDX.NA.HY','price',next?346.7:346],['CDX.NA.IG','field',next?56.1:56]]){
  const exp='2031-12-20',q={n:7,bp,price:110};
  idx[name]={n:9,'5y':{exp,...q,model},levels:{[exp]:{...q,T:4.98}}};
 }
 return {idx};
}
const html='Series through 2026-12-28 Morning note · data through 2026-12-28 CDX.NA.IG five-year closed at 56.1 basis points. CDX.NA.HY five-year priced at 105.96 with the equivalent spread at 346.7 basis points. Every number in this note';
const json=JSON.stringify({_meta:{built:'2026-12-30T09:00:00',conventions:'Spread-Leg 1 price R=40% SOFR DTCC cap'},'2026-12-28':sample(true),'2026-12-24':sample()});
const res=url=>({url,retrievedAt:at,body:Buffer.from(url===page?html:json)});
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-credit-retry-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
test('credit typed and matched note permit replay only within same tape boundary, with originals and handoffs unchanged',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});let calls=0,first;
 try{
  const s=await a.openLaneRetry(),read=guardedLoader(scheduledSourceGate(undefined,{now,mode:'tracker'}),async url=>{calls++;return res(url);});
  const finish=read.beginCapture();first=await collectCredit({now,load:read});const urls=finish(),h=creditHandoffs(first.facts);
  assert.equal(first.facts.length,2);
  // The 12/28 fixture matches the separately recorded public note.
  assert.equal(h.audit.length,0);assert.ok(first.audit.some(x=>x.status==='saved-public-note-reuse'));
  assert.equal((await s.save('credit',[...first.audit,...h.audit],urls,read.peek,{now})).status,'retained-for-retry');
  assert.equal((await s.save('credit',first.audit.filter(x=>x.feed!=='cdx-note'),urls,read.peek,{now})).status,'not-eligible');
  assert.equal((await s.save('credit',[...first.audit,{feed:'cdx_ig',status:'handoff-review'}],urls,read.peek,{now})).status,'not-eligible');
 }finally{await a.release();}
 const b=await beginReviewStateStore(p,{now});
 try{
  const s=await b.openLaneRetry(),shared=sharedResponseLoader(s.input,async url=>{calls++;return res(url)},now,{internalRetry:true,clock:()=>now});
  const second=await collectCredit({now,load:guardedLoader(scheduledSourceGate(undefined,{now,mode:'tracker'}),shared.load)});
  assert.deepEqual(second,first);assert.equal(calls,2);
 }finally{await b.release();}
});
test('the 07:35 New York credit refresh boundary ends both positive and terminal retry reuse even within 15 minutes',()=>{
 const from='2026-12-30T12:30:00.000Z',later=new Date('2026-12-30T12:40:00.000Z');
 assert.notEqual(creditBoundary(new Date(from)),creditBoundary(later));
 assert.equal(internalRetryCurrent(from,later),true);
 assert.equal(internalRetryCurrent(from,later,page),false);
 assert.equal(usableTerminalRetryRecord({url:series,status:403,observedAt:from},later),false);
});
