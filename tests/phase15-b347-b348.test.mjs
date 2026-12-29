import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {guardedLoader,scheduledSourceGate,publicHttpFailure} from '../scripts/phase15-source-gate.mjs';
import {sharedResponseLoader} from '../scripts/phase15-shared-response.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
const now=new Date('2026-12-30T00:00:00Z'),url=dailyUrl('hy','2026-12-29'),other=dailyUrl('sox','2026-12-29');
const gate=()=>scheduledSourceGate(undefined,{now,mode:'tracker'});
test('current run reuses an explicit terminal response only at identical URL; no second request or false success',async()=>{
 let n=0;const load=async u=>{n++;if(u===url)throw publicHttpFailure(402);return {url:u,body:Buffer.from('other')};};
 const read=guardedLoader(gate(),load,{reuseTerminalHttpFailures:true});
 const r=await Promise.allSettled([read(url,100),read(url,100)]);assert.ok(r.every(x=>x.status==='rejected'));assert.equal(n,1);
 await assert.rejects(read(url,100),e=>e.httpStatus===402);assert.equal(n,1);
 assert.equal(read.issues()[0].attempts,1);assert.equal(read.issues()[0].reused,1);
 assert.equal((await read(other,100)).body.toString(),'other');assert.equal(n,2);
 const later=guardedLoader(gate(),load,{reuseTerminalHttpFailures:true});await assert.rejects(later(url,100));assert.equal(n,3);
});
test('transient HTTP 429/503 remains retryable, failed exact URL does not create a body',async()=>{
 for(const code of [429,503]){
  let n=0;const read=guardedLoader(gate(),async u=>{if(++n===1)throw publicHttpFailure(code);return {url:u,body:Buffer.from('ok')};},{reuseTerminalHttpFailures:true});
  await assert.rejects(read(url,100),e=>e.httpStatus===code);assert.equal((await read(url,100)).body.toString(),'ok');assert.equal(n,2);
 }
});
test('shared and guarded successful response buffers remain intact across consumers and caller mutations',async()=>{
 const body=Buffer.from('sample-public-source'),hash=createHash('sha256').update(body).digest('hex'),at='2026-12-29T23:59:00.000Z';
 const bundle={schemaVersion:1,windowStart:at,responses:[{url,status:200,free:true,via:'phase1',retrievedAt:at,bodyBase64:body.toString('base64'),sha256:hash}]};
 const shared=sharedResponseLoader(bundle,async()=>{throw Error('network not permitted in test');},now);
 const first=shared.cached(url,100);first.body[0]=0;assert.equal(shared.cached(url,100).body.toString(),body.toString());
 const read=guardedLoader(gate(),shared.load,{reuseTerminalHttpFailures:true});
 const a=await read(url,100);a.body.fill(0);
 const b=await read(url,100);assert.equal(createHash('sha256').update(b.body).digest('hex'),hash);assert.equal(b.retrievedAt,at);
 assert.equal(shared.report().reused.phase1,3);
});
