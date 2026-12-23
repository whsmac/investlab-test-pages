import test from 'node:test';import assert from 'node:assert/strict';
import {reviewScenarioLog,appendScenarioReview,TRIGGER_IDS,SCENARIO_REVIEW_FORMAT} from '../src/analysis/phase2-scenario-review.mjs';
const opts={consent:true,asOf:'2024-05-01T00:00:00Z'};
const p={format:SCENARIO_REVIEW_FORMAT,id:'synthetic',ticker:'NDX',issuedAt:'2024-01-01T00:00:00Z',horizon:20,initialBands:{lowerPct:-3,upperPct:3},conditions:Object.fromEntries(TRIGGER_IDS.map(k=>[k,'synthetic '+k])),rationale:'initial hypothesis',reviews:[]};
const unknown=()=>Object.fromEntries(TRIGGER_IDS.map(k=>[k,{status:'unknown',evidence:null,sourceUrl:null,availableAt:null}]));
const checks=()=>Object.fromEntries(TRIGGER_IDS.map(k=>[k,{status:'not-met',evidence:'declared',sourceUrl:'https://example.org/test',availableAt:'2024-02-01T00:00:00Z'}]));
const review=(action,extra={})=>({reviewedAt:'2024-02-02T00:00:00Z',action,reason:'review',checks:checks(),replacementBands:null,...extra});
test('mutually exclusive bands, preserved initial and revision history',()=>{const q=appendScenarioReview(p,review('revise',{replacementBands:{lowerPct:-5,upperPct:2}}),opts);assert.equal(p.reviews.length,0);const r=reviewScenarioLog(q,opts);assert.equal(r.original.decline.maxExclusive,-3);assert.equal(r.current.decline.maxExclusive,-5);assert.equal(r.current.sideways.maxExclusive,r.current.rise.min);assert.equal(r.version,2);assert.equal(r.probability,null);assert.equal(r.modelEligible,false);assert.throws(()=>reviewScenarioLog({...p,initialBands:{lowerPct:2,upperPct:2}},opts));});
test('unknown/triggered cannot confirm maintain, hold and invalidate preserve record',()=>{assert.throws(()=>appendScenarioReview(p,review('maintain',{checks:unknown()}),opts));const c=checks();c.credit.status='met';assert.throws(()=>appendScenarioReview(p,review('maintain',{checks:c}),opts));const h=appendScenarioReview(p,review('hold',{checks:unknown()}),opts);assert.equal(reviewScenarioLog(h,opts).state,'hold');const q=appendScenarioReview(h,review('invalidate',{reviewedAt:'2024-03-01T00:00:00Z',checks:c}),opts);assert.equal(reviewScenarioLog(q,opts).state,'invalidate');assert.throws(()=>appendScenarioReview(q,review('revise',{reviewedAt:'2024-04-01T00:00:00Z',replacementBands:{lowerPct:-4,upperPct:4}}),opts));});
test('evidence availability and review sequence guard',()=>{const c=checks();c.fx.availableAt='2024-03-01T00:00:00Z';assert.throws(()=>appendScenarioReview(p,review('maintain',{checks:c}),opts));assert.throws(()=>appendScenarioReview(p,review('hold',{reviewedAt:p.issuedAt}),opts));assert.throws(()=>appendScenarioReview(p,review('hold',{replacementBands:p.initialBands}),opts));assert.throws(()=>reviewScenarioLog(p,{...opts,consent:false}));});

import {compareScenarioBands,scenarioCheckChanges} from '../src/analysis/phase2-scenario-review.mjs';
test('16-10 replay includes boundaries exactly, never adds versions for hold or invalidation',()=>{
 const r=reviewScenarioLog({...p,reviews:[review('revise',{replacementBands:{lowerPct:-5,upperPct:2}}),
  review('hold',{reviewedAt:'2024-02-03T00:00:00Z'}),review('invalidate',{reviewedAt:'2024-02-04T00:00:00Z'})]},opts);
 for(const [pct,a,b] of [[-100,'decline','decline'],[-5,'decline','sideways'],[-3,'sideways','sideways'],[2,'sideways','rise'],[3,'rise','rise']])
  assert.deepEqual(compareScenarioBands(r,pct).map(x=>x.category),[a,b]);
 for(const n of [null,-101,Infinity,NaN])assert.throws(()=>compareScenarioBands(r,n));
 assert.equal(r.state,'invalidate');assert.equal(r.probability,null);
});
test('16-10 a change of interpretation does not imply new evidence, missing is never a reversal',()=>{
 const c=checks();c.price.status='met';c.credit.availableAt='2024-02-02T00:00:00Z';c.fx.availableAt='2024-02-02T01:00:00Z';c.shock=unknown().shock;
 const r=reviewScenarioLog({...p,reviews:[review('maintain'),review('hold',{reviewedAt:'2024-02-03T00:00:00Z',checks:c})]},opts);
 const [a,b]=scenarioCheckChanges(r);
 assert.ok(a.checks.every(x=>x.changed===null&&x.newlyAvailable));
 assert.deepEqual(b.checks.map(x=>[x.changed,x.newlyAvailable]),[[false,false],[true,false],[false,false],[false,true],[null,null]]);
});
