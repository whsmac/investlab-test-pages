import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceGate,guardedLoader} from '../scripts/phase15-source-gate.mjs';
import {execFileSync} from 'node:child_process';
const now=new Date('2026-12-29T22:30:00.000Z');
const origin='https://source.example';
const rule={origin,path:'/data',match:'exact',query:{id:'A'},decision:'eligible',
 termsUrl:'https://source.example/terms',automatedAccess:true,privateRetention:true,definitionVerified:true,
 definition:'Daily published adjusted-close-free series A (points)',reason:'Synthetic test evidence'};
const gate=(rules=[rule])=>createSourceGate({schemaVersion:1,runDay:'2026-12-30',rules},{now});
test('private run-day manifest uses KST and requires three affirmative checks',()=>{
 for(const patch of [{automatedAccess:false},{privateRetention:false},{definitionVerified:false},{termsUrl:null},{reason:''}]){
  assert.throws(()=>gate([{...rule,...patch}]),/invalid-source-gate/);
 }
 assert.throws(()=>createSourceGate({schemaVersion:1,runDay:'2026-12-29',rules:[rule]},{now}),/invalid-source-gate/);
});
test('scope is exact, query identifiers cannot be swapped or duplicated',()=>{
 const g=gate();
 assert.equal(g.authorize(origin+'/data?id=A&date=2026-12-29'),origin+'/data?id=A&date=2026-12-29');
 for(const tail of ['/data?id=B','/data?id=A&id=B','/data-extra?id=A','/other?id=A']){
  assert.throws(()=>g.authorize(origin+tail),/unreviewed-source/);
 }
 assert.throws(()=>g.authorize('https://source.example.evil.test/data?id=A'),/unreviewed-source/);
 assert.throws(()=>g.authorize('https://user:secret@source.example/data?id=A'),/invalid-source-gate/);
 assert.ok(g.report().every(x=>!JSON.stringify(x).includes('secret')&&!JSON.stringify(x).includes('?')));
});
test('explicit rights or definition hold overrides even an otherwise eligible scope',()=>{
 const broad={...rule,path:'/data/',match:'prefix',query:{}};
 const denied={...rule,path:'/data/one',decision:'rights-hold'};
 const g=gate([broad,denied]);
 assert.throws(()=>g.authorize(origin+'/data/one?id=A'),/rights-hold/);
 assert.equal(g.authorize(origin+'/data/two?id=A'),origin+'/data/two?id=A');
 assert.throws(()=>gate([rule,{...rule,decision:'definition-hold'}]).authorize(origin+'/data?id=A'),/definition-hold/);
 assert.throws(()=>gate([rule,rule]).authorize(origin+'/data?id=A'),/ambiguous-source-gate/);
});
test('exact public response is reused in flight and across collectors, failure is retryable',async()=>{
 let calls=0,fail=true;
 const load=guardedLoader(gate(),async(url)=>{calls++;if(fail)throw Error('timeout');
  return {url,body:Buffer.from('fixture'),retrievedAt:now.toISOString()};});
 const url=origin+'/data?id=A';
 await assert.rejects(load(url,100),/timeout/);fail=false;
 const [a,b]=await Promise.all([load(url,100),load(url,100)]);
 assert.equal(a,b);assert.equal(calls,2);
 await assert.rejects(load(url,2),/invalid-source-response/);assert.equal(calls,2);
 await assert.rejects(load(origin+'/data?id=B',100),/unreviewed-source/);assert.equal(calls,2);
});
test('missing review denies network without interrupting unrelated allowed route',async()=>{
 const calls=[],load=guardedLoader(gate(),async url=>{calls.push(url);return {url,body:Buffer.from('ok')};});
 const results=await Promise.allSettled([load(origin+'/data?id=B',10),load(origin+'/data?id=A',10)]);
 assert.equal(results[0].status,'rejected');assert.equal(results[1].status,'fulfilled');assert.equal(calls.length,1);
 await assert.rejects(guardedLoader(null,async()=>assert.fail('network'))(origin+'/data?id=A',10),/source-gate-missing/);
});
test('account CLI requires existing checkpoint, while its read-only query remains available',()=>{
 const p=new URL('../scripts/phase15-account-collect.mjs',import.meta.url);
 const env={...process.env};delete env.PHASE15_SEEN;
 assert.match(execFileSync(process.execPath,[p.pathname,'--seen-query'],{encoding:'utf8',env}),/select document_key from valid_rows/);
 assert.throws(()=>execFileSync(process.execPath,[p.pathname],{encoding:'utf8',env,stdio:['ignore','pipe','pipe']}),e=>e.stderr.includes('seen-checkpoint-required'));
});
