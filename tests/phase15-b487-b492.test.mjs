import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {beginReviewStateStore,inspectLaneRetryCheckpoint} from '../scripts/phase15-review-state-store.mjs';
import {mergeInternalRetryInputs} from '../scripts/phase15-lane-retry.mjs';
import {sharedResponseLoader} from '../scripts/phase15-shared-response.mjs';
import {guardedLoader,scheduledSourceGate} from '../scripts/phase15-source-gate.mjs';
import {weeklyUrl} from '../src/market/phase15-account-weekly.mjs';
const retrievedAt='2026-12-29T19:00:00.000Z',now=new Date('2026-12-29T19:05:00.000Z');
const url=weeklyUrl('WRESBAL','2026-12-29'),res={url,retrievedAt,body:Buffer.from('private-test-weekly')};
const clean=[{feed:'WRESBAL',status:'checked',gaps:0,conflicts:0}];
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-lane-retry-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
test('closed clean lane retains exact response across restart and reuses it under the original gate',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});
 try{
  const state=await a.openLaneRetry();assert.equal(state.count,0);
  const read=guardedLoader(scheduledSourceGate(undefined,{now,mode:'tracker'}),async()=>res);
  const finish=read.beginCapture();await read(url,100);await read(url,100);
  assert.deepEqual(finish(),[url]);
  assert.deepEqual(await state.save('weekly',clean,[url,url],read.peek,{now}),{status:'retained-for-retry',count:1});
 }finally{await a.release();}
 assert.equal((await stat(join(p,'lane-retry-responses.json'))).mode&0o077,0);
 assert.deepEqual(await inspectLaneRetryCheckpoint(p,{now}),{status:'ready',count:1,lanes:1,stored:false});
 const b=await beginReviewStateStore(p,{now});let retry;
 try{
  retry=await b.openLaneRetry();assert.equal(retry.count,1);
  assert.equal((await inspectLaneRetryCheckpoint(p,{now})).status,'empty');
  let network=0;const shared=sharedResponseLoader(retry.input,async()=>{network++;return res;},now,{internalRetry:true,clock:()=>now});
  const read=guardedLoader(scheduledSourceGate(undefined,{now,mode:'tracker'}),shared.load);
  assert.deepEqual(await read(url,100),res);assert.equal(network,0);
  assert.equal((await b.openLaneRetry()).status,'checkpoint-not-held-or-already-opened');
  assert.equal((await retry.save('weekly',[{...clean[0],status:'retry'}],[url],read.peek,{now})).status,'not-eligible');
 }finally{await b.release();}
 assert.equal((await retry.save('weekly',clean,[url],async()=>res,{now})).status,'checkpoint-not-held');
 assert.equal((await inspectLaneRetryCheckpoint(p,{now})).count,0);
});
test('nested review, nonregistered URLs, missing responses and explicit handoff do not populate internal cache',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});
 try{
  const s=await a.openLaneRetry();
  for(const audit of [[{status:'checked',editions:[{status:'table-review'}]}],[{status:'checked',conflicts:['a']}],[{status:'checked',partial:true}]]){
   assert.equal((await s.save('chips',audit,[url],async()=>res,{now})).status,'not-eligible');
  }
  assert.equal((await s.save('weekly',clean,['https://example.com/'],async()=>res,{now})).status,'not-eligible');
  assert.equal((await s.save('weekly',clean,[url],async()=>null,{now})).status,'not-eligible');
  await s.save('weekly',clean,[url],async()=>res,{now});
 }finally{await a.release();}
 const b=await beginReviewStateStore(p,{now});
 try{
  const s=await b.openLaneRetry({explicit:true});assert.equal(s.status,'explicit-shared-priority');assert.equal(s.input,undefined);
  assert.equal((await s.save('weekly',clean,[url],async()=>res,{now})).status,'explicit-shared-priority');
 }finally{await b.release();}
 assert.equal((await inspectLaneRetryCheckpoint(p,{now})).count,0);
});
test('internal handoff expires at actual use; conflicting local copies trigger normal fetch rather than block',async()=>{
 const row={url,retrievedAt,via:'tracker',status:200,free:true,bodyBase64:res.body.toString('base64'),sha256:createHash('sha256').update(res.body).digest('hex')};
 const input={schemaVersion:1,windowStart:retrievedAt,responses:[row]};
 const otherBody=Buffer.from('other'),other={...row,bodyBase64:otherBody.toString('base64'),sha256:createHash('sha256').update(otherBody).digest('hex')};
 assert.equal(mergeInternalRetryInputs(input,{...input,responses:[other]}),undefined);
 const merged=mergeInternalRetryInputs(input,input);assert.equal(merged.responses.length,1);
 let network=0;const loader=sharedResponseLoader(merged,async()=>{network++;return res;},now,{internalRetry:true,clock:()=>new Date('2026-12-29T19:16:00.000Z')});
 assert.deepEqual(await loader.load(url,100),res);assert.equal(network,1);
});
test('corrupt retry file kept for review, not exposed or overwritten',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});
 try{const s=await a.openLaneRetry();await s.save('weekly',clean,[url],async()=>res,{now});}finally{await a.release();}
 const f=join(p,'lane-retry-responses.json'),raw=JSON.parse(await readFile(f,'utf8'));raw.lanes[0].rows[0].sha256='0'.repeat(64);await writeFile(f,JSON.stringify(raw));
 const b=await beginReviewStateStore(p,{now});try{const s=await b.openLaneRetry();assert.equal(s.status,'invalid-or-unreadable');assert.equal(s.input,undefined);}finally{await b.release();}
 assert.deepEqual(JSON.parse(await readFile(f,'utf8')),raw);
});
test('conflicting lane cache exclusion survives the daily merge even when all its rows are excluded',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});
 const second={...res,body:Buffer.from('different-original')};
 try{
  const s=await a.openLaneRetry();
  assert.equal((await s.save('weekly',clean,[url],async()=>res,{now})).status,'retained-for-retry');
  assert.equal((await s.save('pairs',clean,[url],async()=>second,{now})).status,'retained-for-retry');
 }finally{await a.release();}
 const summary=await inspectLaneRetryCheckpoint(p,{now});
 assert.deepEqual(summary,{status:'expired-or-conflicting',count:0,lanes:2,conflictCount:1,stored:false});
 const b=await beginReviewStateStore(p,{now});
 try{
  const s=await b.openLaneRetry();assert.equal(s.conflictCount,1);
  const row={url,retrievedAt,via:'tracker',status:200,free:true,bodyBase64:res.body.toString('base64'),sha256:createHash('sha256').update(res.body).digest('hex')};
  const otherUrl=weeklyUrl('WRESBAL','2026-12-30'),other={...row,url:otherUrl};
  const daily={schemaVersion:1,windowStart:retrievedAt,responses:[row,other]};
  const merged=mergeInternalRetryInputs(daily,s.input);
  assert.deepEqual(merged.responses,[other]);assert.equal(merged.conflictUrls,undefined);
  let calls=0;const loader=sharedResponseLoader(merged,async()=>{calls++;return second;},now,{internalRetry:true,clock:()=>now});
  assert.deepEqual(await loader.load(url,100),second);assert.equal(calls,1);
  assert.deepEqual(await loader.load(otherUrl,100),{...res,url:otherUrl});assert.equal(calls,1);
 }finally{await b.release();}
});
