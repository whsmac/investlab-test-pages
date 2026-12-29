import test from 'node:test';
import assert from 'node:assert/strict';
import {readPage,readIdentity,errorStatus,IdentityTransportError} from '../src/market/phase15-account-read.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
const now=Date.parse('2026-12-30T00:00:00Z');
test('nested HTTP failures are not masked by success status, denial stays highest priority',async()=>{
 assert.equal(errorStatus({status:200,error:{status:503}}),503);
 assert.equal(errorStatus({status:0,error:{status:402}}),402);
 assert.equal(errorStatus({status:503,error:{status:402}}),402);
 assert.equal(errorStatus({status:503,error:{response:{status:403}}}),403);
 let calls=0;
 const page=await readPage(async()=>++calls===1?{status:200,error:{status:503}}:{data:['ok'],status:200},()=>true);
 assert.equal(calls,2);assert.deepEqual(page.data,['ok']);
});
test('a second thrown network failure stays typed and bounded; access failure is not retried',async()=>{
 let calls=0;
 const c={auth:{getUser:async()=>{calls++;throw new TypeError('network');}}};
 await assert.rejects(readIdentity(c,()=>true),IdentityTransportError);assert.equal(calls,2);
 calls=0;
 const e=await readPage(async()=>{calls++;throw Object.assign(new TypeError('access'),{status:403});},()=>true);
 assert.equal(errorStatus(e),403);assert.equal(calls,1);
});
test('nested denial and transport errors preserve unrelated restore lanes and mark only affected prefixes',async()=>{
 const counts={},unavailable=[];
 const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from:()=>({select(){return this},eq(){return this},like(_,p){this.p=p;return this},order(){return this},range(){
  counts[this.p]=(counts[this.p]??0)+1;
  if(this.p==='p15release%')return {status:200,error:{status:503}};
  if(this.p==='p15obs%')return {status:200,error:{status:403}};
  return {data:[],count:0};
 }})};
 assert.deepEqual(await readReleases(client,()=>true,{now,onUnavailable:(...x)=>unavailable.push(x)}),[]);
 assert.equal(counts['p15release%'],2);assert.equal(counts['p15obs%'],1);assert.equal(counts['p15inventory%'],1);
 assert.deepEqual(unavailable,[['p15release',{manualOnly:false,httpStatus:503}],['p15obs',{manualOnly:true,httpStatus:403}]]);
});

import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {prepareGapDisposition} from '../src/market/phase15-gap-disposition.mjs';
test('Crossd earnings targets are excluded, not treated as margin or a dated publication',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[18];
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(h.uniqueReferences,109);
 const r=h.references.find(x=>x.sourceUrl==='https://www.crossd.io/earnings/nasdaq100/');
 assert.deepEqual([r.id,r.asOf,r.kind,r.outcome,r.reason,publicResearchReportDate(r)],['nasdaq100_growth_margin',null,'보고','different-definition','wrong-metric',null]);
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});assert.equal(q.uniqueSourceTasks,94);
 const g=prepareGapDisposition({knownAt,publicHistory:h});assert.equal(g.explicitGapCount,14);assert.equal(g.sourceOnlyConstraints,10);assert.equal(g.confirmedUnavailableCount,0);
});
