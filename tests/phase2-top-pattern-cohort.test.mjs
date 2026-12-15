import test from 'node:test';import assert from 'node:assert/strict';
import {reviewTopPatternCohort as review} from '../src/analysis/phase2-top-pattern-cohort.mjs';
import {TOP_PATTERNS} from '../src/analysis/phase2-pattern-claims.mjs';
const h='a'.repeat(64),day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),patterns=TOP_PATTERNS.map(x=>x[0]);
function packet(){
 const windows=[],observations=[],signals=[];
 for(const [k,i] of [1,8,15,22].entries()){
  const anchor=day(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=[1,2,3,4,5].map(n=>day(i+n));
  windows.push({anchor,issuedAt,inputAvailableThrough,sessions});
  const values=k%2===0?[100,105,89,92,95,98]:[100,101,102,103,104,105];
  observations.push(...[anchor,...sessions].map((date,n)=>({date,close:values[n],availableAt:date+'T21:00:00Z',sourceRef:'fixture'})));
  signals.push(...patterns.map((pattern,j)=>({id:'s'+k+'-'+j,anchor,pattern,definitionHash:h,state:k<2,publishedAt:anchor+'T20:00:00Z',availableAt:inputAvailableThrough,sourceUrl:'https://example.org/'+pattern,sourceVersion:'v1',evidenceHash:h})));
 }
 return {format:'INVESTLAB_TOP_PATTERN_COHORT_LOCAL_V1',classification:'synthetic',plan:{ticker:'NDX',horizon:5,dropPct:10,windows,definitionHashes:Object.fromEntries(patterns.map(p=>[p,h])),sourceRef:'fixture',lockedAt:'2023-12-01T00:00:00Z'},observations,signals}
}
const run=(p=packet())=>review(p,{consent:true,asOf:'2024-02-01T00:00:00Z'});
test('seven patterns share same complete cohort, hit false and miss, return and peak lead',()=>{const x=run();assert.equal(x.commonCount,4);assert.equal(x.summaries.length,7);for(const s of x.summaries){assert.deepEqual([s.tp,s.fp,s.fn,s.tn],[1,1,1,1]);assert.equal(s.falsePositiveRate,.5);assert.equal(s.missRate,.5);assert.equal(s.meanLeadSessions,2);assert.equal(s.meanPeakLeadSessions,1)}assert.equal(x.audit[0].preDropPeakDate,day(2));assert.ok(Math.abs(x.audit[0].maxDrawdownPct-100*(89/105-1))<1e-9);assert.equal(x.actualEvaluatedWindows,0)});
test('missing and late pattern excludes all patterns on same anchor',()=>{const p=packet();p.signals.shift();p.signals.find(s=>s.anchor===day(8)).availableAt=day(9)+'T00:00:00Z';const x=run(p);assert.equal(x.commonCount,2);assert.equal(x.audit[0].status,'pattern-input-incomplete');assert.equal(x.audit[1].status,'pattern-input-incomplete');assert.ok(x.summaries.every(s=>s.n===2))});
test('missing outcome interrupts entire window; no interpolation',()=>{const p=packet();p.observations=p.observations.filter(o=>o.date!==day(3));const x=run(p);assert.equal(x.commonCount,3);assert.equal(x.audit[0].status,'missing-observation')});
test('reject duplicate, changed definition, late lock, wrong source or no consent',()=>{for(const m of [p=>p.signals.push({...p.signals[0],id:'dup'}),p=>p.signals[0].definitionHash='b'.repeat(64),p=>p.plan.lockedAt=day(1)+'T21:00:00Z',p=>p.observations[0].sourceRef='other']){const p=packet();m(p);assert.throws(()=>run(p))}assert.throws(()=>review(packet(),{asOf:'2024-02-01T00:00:00Z'}))});
test('zero sample and unknown states never converted to negative signal',()=>{const p=packet();p.signals=[];const x=run(p);assert.equal(x.commonCount,0);assert.equal(x.summaries[0].precision,null);assert.equal(x.minimumSampleMet,false);assert.equal(x.modelEligible,false)});
