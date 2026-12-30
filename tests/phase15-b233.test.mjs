import test from 'node:test';
import assert from 'node:assert/strict';
import {publicHttpFailure,httpIssueFields} from '../scripts/phase15-source-gate.mjs';
import {collectWeekly,collectFsr,collectGpu,collectPairs,collectAnnual,reviewHbm} from '../scripts/phase15-account-collect.mjs';
import {collectChips,collectInventory,collectResearch} from '../scripts/phase15-chip-intake.mjs';
import {collectCredit} from '../scripts/phase15-credit-median.mjs';
const now=new Date('2026-12-30T00:00:00Z');
test('B233 HTTP evidence only, generic failure is not a payment requirement',()=>{
 assert.deepEqual(httpIssueFields(new Error('payment-required-http')), {});
 assert.deepEqual(httpIssueFields({httpStatus:'402'}),{});
 assert.deepEqual(httpIssueFields({httpStatus:402,message:'secret'}),{httpStatus:402,reason:'payment-required-http'});
});
test('B233 independent collectors preserve feed, distinct actual HTTP status and no candidate',async()=>{
 for(const [fn,code] of [[collectWeekly,402],[collectFsr,401],[collectGpu,403],[collectPairs,429],[collectAnnual,402],[collectChips,403],[collectInventory,402],[collectResearch,404]]){
  const r=await fn({now,load:async()=>{throw publicHttpFailure(code)}});
  assert.equal(r.documents.length,0,fn.name);
  const issues=r.audit.flatMap(a=>[a,...(a.windows??[]).flatMap(w=>(w.failures??[]).map(f=>({...f,feed:a.feed})))]).filter(a=>a.httpStatus!==undefined);
  assert.ok(issues.length,fn.name);
  assert.ok(issues.every(a=>a.feed&&a.httpStatus===code&&a.reason===publicHttpFailure(code).message),fn.name);
 }
 const h=await reviewHbm({now,load:async()=>{throw publicHttpFailure(402)}});
 assert.equal(h.feed,'hbm');assert.equal(h.reason,'payment-required-http');
 const generic=await reviewHbm({now,load:async()=>{throw Error('raw secret')}});
 assert.equal(generic.reason,'daily-report-unavailable-or-changed');assert.equal(generic.httpStatus,undefined);
});

test('B233 credit shared response failure names both affected feeds',async()=>{
 const r=await collectCredit({now:new Date('2027-01-05T15:00:00Z'),load:async()=>{throw publicHttpFailure(402)}});
 assert.equal(r.facts.length,0);
 assert.deepEqual(r.audit.filter(x=>x.httpStatus===402).map(x=>x.feed).sort(),['cdx_hy','cdx_ig']);
});

import {weeklyUrl} from '../src/market/phase15-account-weekly.mjs';
test('weekly format rejection preserves actual source retrieval but not observation coverage',async()=>{
 const r=await collectWeekly({now,load:async(feed,end,delta)=>({url:weeklyUrl(feed,end,delta),retrievedAt:now.toISOString(),body:Buffer.from('unknown schema')})});
 assert.equal(r.documents.length,0);assert.equal(r.audit.length,2);
 for(const a of r.audit){assert.equal(a.status,'retry');assert.equal(a.sourceUrl,weeklyUrl(a.feed,'2026-12-30'));assert.equal(a.retrievedAt,now.toISOString());assert.equal(a.latest,undefined);}
});
