import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {guardedLoader,scheduledSourceGate,httpIssueFields} from '../scripts/phase15-source-gate.mjs';
import {sharedResponseLoader} from '../scripts/phase15-shared-response.mjs';
import {buildRetryResponses} from '../scripts/phase15-retry-response.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
const url=dailyUrl('yvix','2026-12-29','2026-12-28'),positiveAt='2026-12-29T23:00:00.000Z',terminalAt='2026-12-29T23:08:00.000Z';
const body=Buffer.from('fixture'),response={url,body,retrievedAt:positiveAt};
const bundle={schemaVersion:1,windowStart:positiveAt,responses:[{url,retrievedAt:positiveAt,via:'tracker',status:200,free:true,bodyBase64:body.toString('base64'),sha256:createHash('sha256').update(body).digest('hex')}]};
const record={url,status:403,observedAt:terminalAt};
function fixture(){
 let now=new Date('2026-12-29T23:10:00.000Z'),calls=0;const retained=[];
 const shared=sharedResponseLoader(bundle,async()=>{calls++;return {...response,retrievedAt:now.toISOString()};},now,{internalRetry:true,clock:()=>now});
 const read=guardedLoader(scheduledSourceGate(undefined,{now,mode:'tracker'}),shared.load,{reuseTerminalHttpFailures:true,priorTerminal:[record],hasPositive:shared.hasUsable,clock:()=>now,onTerminal:r=>retained.push(r)});
 return {shared,read,retained,advance:t=>{now=new Date(t);},calls:()=>calls};
}
test('expired positive cache cannot discard still-valid terminal status before first actual consumer',async()=>{
 const f=fixture();assert.equal(f.shared.hasUsable(url,100),true);assert.deepEqual(f.shared.report().reused,{});
 f.advance('2026-12-29T23:16:00.000Z');assert.equal(f.shared.hasUsable(url,100),false);
 await assert.rejects(f.read(url,100),e=>{const x=httpIssueFields(e);assert.equal(x.httpObservedAt,terminalAt);assert.equal(x.reusedHttpFailure,true);return true;});
 assert.equal(f.calls(),0);assert.deepEqual(f.retained,[record]);assert.deepEqual(f.read.issues().map(r=>[r.attempts,r.reused]),[[0,1]]);
 f.advance('2026-12-29T23:24:00.000Z');await f.read(url,100);assert.equal(f.calls(),1);
});
test('fresh positive response wins, inspection does not count as reuse, and in-run coalescing remains stable',async()=>{
 const f=fixture();assert.equal(f.shared.hasUsable(url,2),false);assert.equal(f.shared.hasUsable(url,100),true);
 const first=await f.read(url,100);assert.equal(first.retrievedAt,positiveAt);assert.equal(f.calls(),0);
 assert.deepEqual(f.shared.report().reused,{tracker:1});assert.deepEqual(f.retained,[]);
 f.advance('2026-12-29T23:16:00.000Z');const second=await f.read(url,100);
 assert.deepEqual(second,first);assert.equal(f.calls(),0);assert.deepEqual(f.shared.report().reused,{tracker:1});
});
test('daily retry response not retained when another checked diagnostic for same URL mismatches retrieval',async()=>{
 const now=new Date('2026-12-29T23:10:00.000Z');
 const a={feed:'yvix',start:'2026-12-28',end:'2026-12-29',latest:'2026-12-29',sourceUrl:url,retrievedAt:positiveAt,status:'checked',pending:null,conflicts:0};
 const b={...a,retrievedAt:'2026-12-29T23:01:00.000Z'};
 assert.equal((await buildRetryResponses([a,a],async()=>response,{now})).count,1);
 for(const checks of [[a,b],[b,a]])assert.equal((await buildRetryResponses(checks,async()=>response,{now})).count,0);
 let reads=0;assert.equal((await buildRetryResponses([a,a],async()=>++reads===1?response:null,{now})).count,0);
});
