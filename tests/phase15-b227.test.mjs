import test from 'node:test';
import assert from 'node:assert/strict';
import {guardedLoader,scheduledSourceGate,publicHttpFailure} from '../scripts/phase15-source-gate.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {collect} from '../scripts/phase15-account-collect.mjs';
const now=new Date('2026-12-30T00:00:00Z');
test('B227 observed HTTP 402 distinct from 401/403/429, no paid inference from generic failure',()=>{
 for(const [code,reason] of [[402,'payment-required-http'],[401,'authentication-required-http'],[403,'access-denied-http'],[404,'not-found-http'],[429,'rate-limited-http'],[503,'server-error-http']]){
  assert.equal(publicHttpFailure(code).message,reason);
  assert.equal(publicHttpFailure(code).httpStatus,code);
 }
});
test('B227 shared guarded failure is counted once, sanitized, retryable and success does not invent receipt',async()=>{
 const gate=scheduledSourceGate(undefined,{now,mode:'tracker'}),url=dailyUrl('hy','2026-12-29');
 let attempts=0;
 const read=guardedLoader(gate,async u=>{
  if(++attempts===1)throw publicHttpFailure(402);
  return {url:u,body:Buffer.from('fixture'),retrievedAt:now.toISOString()};
 });
 const results=await Promise.allSettled([read(url,1000),read(url,1000)]);
 assert.ok(results.every(x=>x.status==='rejected'));
 assert.equal(attempts,1);
 const [issue]=read.issues();assert.equal(issue.httpStatus,402);assert.equal(issue.attempts,1);assert.equal(issue.series,'BAMLH0A0HYM2');
 assert.ok(!JSON.stringify(issue).includes('cosd'));
 await read(url,1000);await read(url,1000);
 assert.equal(attempts,2);assert.equal(read.issues().length,1);
});
test('B227 daily collector names the affected feed and preserves failure reason without candidates',async()=>{
 const r=await collect({now,feeds:['hy','nq'],load:async feed=>{throw publicHttpFailure(feed==='hy'?402:403)}});
 assert.equal(r.documents.length,0);
 assert.equal(r.audit.find(x=>x.feed==='hy').reason,'payment-required-http');
 assert.equal(r.audit.find(x=>x.feed==='nq').reason,'access-denied-http');
});
