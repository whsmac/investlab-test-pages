import test from 'node:test';import assert from 'node:assert/strict';
import {reviewTopPatternCohort as review} from '../src/analysis/phase2-top-pattern-cohort.mjs';
import {packet,day} from './top-pattern-cohort-fixture.mjs';
const run=(p=packet())=>review(p,{consent:true,asOf:'2024-02-01T00:00:00Z'});
test('seven patterns share same complete cohort, hit false and miss, return and peak lead',()=>{const x=run();assert.equal(x.commonCount,4);assert.equal(x.summaries.length,7);for(const s of x.summaries){assert.deepEqual([s.tp,s.fp,s.fn,s.tn],[1,1,1,1]);assert.equal(s.falsePositiveRate,.5);assert.equal(s.missRate,.5);assert.equal(s.meanLeadSessions,2);assert.equal(s.meanPeakLeadSessions,1)}assert.equal(x.audit[0].preDropPeakDate,day(2));assert.ok(Math.abs(x.audit[0].maxDrawdownPct-100*(89/105-1))<1e-9);assert.equal(x.actualEvaluatedWindows,0)});
test('missing and late pattern excludes all patterns on same anchor',()=>{const p=packet();p.signals.shift();p.signals.find(s=>s.anchor===day(8)).availableAt=day(9)+'T00:00:00Z';const x=run(p);assert.equal(x.commonCount,2);assert.equal(x.audit[0].status,'pattern-input-incomplete');assert.equal(x.audit[1].status,'pattern-input-incomplete');assert.ok(x.summaries.every(s=>s.n===2))});
test('missing outcome interrupts entire window; no interpolation',()=>{const p=packet();p.observations=p.observations.filter(o=>o.date!==day(3));const x=run(p);assert.equal(x.commonCount,3);assert.equal(x.audit[0].status,'missing-observation')});
test('reject duplicate, changed definition, late lock, wrong source or no consent',()=>{for(const m of [p=>p.signals.push({...p.signals[0],id:'dup'}),p=>p.signals[0].definitionHash='b'.repeat(64),p=>p.plan.lockedAt=day(1)+'T21:00:00Z',p=>p.observations[0].sourceRef='other']){const p=packet();m(p);assert.throws(()=>run(p))}assert.throws(()=>review(packet(),{asOf:'2024-02-01T00:00:00Z'}))});
test('zero sample and unknown states never converted to negative signal',()=>{const p=packet();p.signals=[];const x=run(p);assert.equal(x.commonCount,0);assert.equal(x.summaries[0].precision,null);assert.equal(x.minimumSampleMet,false);assert.equal(x.modelEligible,false)});
test('tied peak uses first and last occurrence before the drop, excluding rebound',()=>{
 const p=packet();
 [100,100,100,90,110,110].forEach((x,i)=>p.observations[i].close=x);
 const r=run(p),a=r.audit[0],s=r.summaries[0];
 assert.deepEqual([a.preDropPeakDate,a.lastPeakDate,a.peakCount,a.firstDownsideDate],[day(1),day(3),3,day(4)]);
 assert.deepEqual([s.meanPeakLeadSessions,s.meanLastPeakLeadSessions,s.tiedHits],[0,2,1]);
 assert.equal(r.audit[1].peakCount,null);
});
test('pending observation window never leaks peak or return into common cases',()=>{
 const p=packet();p.observations=p.observations.slice(0,-3);
 const r=review(p,{consent:true,asOf:day(25)+'T00:00:00Z'});
 assert.equal(r.commonCount,3);
 assert.deepEqual([r.audit[3].status,r.audit[3].lastPeakDate,r.audit[3].returnPct],['pending',null,null]);
});
