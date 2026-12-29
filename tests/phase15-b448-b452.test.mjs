import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore,inspectRetryCheckpoint} from '../scripts/phase15-review-state-store.mjs';
import {writeRetryResponses} from '../scripts/phase15-retry-response.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {sharedResponseLoader} from '../scripts/phase15-shared-response.mjs';
const retrievedAt='2026-12-29T23:00:00.000Z',now=new Date('2026-12-29T23:05:00.000Z');
const url=dailyUrl('yvix','2026-12-29','2026-12-28');
const report={feed:'yvix',start:'2026-12-28',end:'2026-12-29',latest:'2026-12-29',sourceUrl:url,retrievedAt,status:'checked',pending:null,conflicts:0};
const res={url,retrievedAt,body:Buffer.from('fixture-private')};
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-persistent-retry-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
test('normal daily parse checkpoint survives a later lane failure and restarts with original retrieval',async t=>{
 const p=await dir(t),store=await beginReviewStateStore(p,{now});
 try{
  assert.equal((await store.readRetry()).count,0);
  await assert.rejects(async()=>{await store.saveRetry([report],async()=>res,{now});throw Error('later lane');},/later lane/);
 }finally{await store.release();}
 const pre=await inspectRetryCheckpoint(p,{now});
 assert.deepEqual(pre,{status:'ready',count:1,location:'checkpoint'});
 assert.doesNotMatch(JSON.stringify(pre),/fixture|query1|bodyBase64/);
 const next=await beginReviewStateStore(p,{now});
 try{
  const x=await next.readRetry();
  const shared=sharedResponseLoader(x.input,()=>{throw Error('duplicate network');},now);
  assert.deepEqual(await shared.load(url,100),res);
 }finally{await next.release();}
 assert.equal((await stat(join(p,'retry-responses.json'))).mode&0o077,0);
 assert.equal((await store.saveRetry([report],async()=>res,{now})).status,'checkpoint-not-held');
});
test('new incomplete or explicit phase-one pass invalidates prior retry, never resurrects fallback',async t=>{
 const p=await dir(t),fallback=await dir(t);
 await writeRetryResponses(fallback,[report],async()=>res,{now});
 const store=await beginReviewStateStore(p,{now,fallbackDir:fallback});
 try{
  assert.equal((await store.readRetry()).location,'previous-run');
  assert.equal((await store.readRetry({explicit:true})).status,'explicit-shared-priority');
  await store.saveRetry([report],async()=>res,{now});
  assert.equal((await store.readRetry()).location,'checkpoint');
  await store.saveRetry([{...report,status:'peer-review'}],async()=>res,{now});
  assert.equal((await store.readRetry()).status,'no-eligible-response');
  await store.saveRetry([report],async()=>res,{now});
  await store.saveRetry([report],()=>{throw Error('should not peek');},{now,explicit:true});
  assert.equal((await store.readRetry()).status,'no-eligible-response');
 }finally{await store.release();}
 assert.equal((await inspectRetryCheckpoint(p,{now,fallbackDir:fallback})).status,'no-eligible-response');
});
test('expired or corrupt persistent checkpoint will not fall back; explicit shared remains dominant',async t=>{
 const p=await dir(t),fallback=await dir(t),store=await beginReviewStateStore(p,{now});
 await writeRetryResponses(fallback,[report],async()=>res,{now});
 try{await store.saveRetry([report],async()=>res,{now});}finally{await store.release();}
 assert.equal((await inspectRetryCheckpoint(p,{now:new Date('2026-12-29T23:16:00.000Z'),fallbackDir:fallback})).status,'expired-or-out-of-scope');
 const f=join(p,'retry-responses.json'),x=JSON.parse(await readFile(f,'utf8'));
 x.responses[0].sha256='0'.repeat(64);await writeFile(f,JSON.stringify(x));
 assert.equal((await inspectRetryCheckpoint(p,{now,fallbackDir:fallback})).status,'invalid-or-unreadable');
 assert.equal((await inspectRetryCheckpoint(p,{now,fallbackDir:fallback,explicit:true})).status,'explicit-shared-priority');
});
