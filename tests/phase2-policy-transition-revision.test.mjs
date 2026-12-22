import test from 'node:test';import assert from 'node:assert/strict';
import {reviewPolicyTransitionRevisions} from '../src/analysis/phase2-policy-transition-revision.mjs';
const stamp=d=>'2024-06-'+String(d).padStart(2,'0')+'T12:00:00Z';
const day=d=>stamp(d).slice(0,10);
const decision=(id,d,priorRangeBp,newRangeBp)=>({id,publishedAt:stamp(d),availableAt:stamp(d),priorRangeBp,newRangeBp,sourceUrl:'https://example.org/'+id,sourceVersion:'v1'});
const forecast=(id,d,from,to,sourceId='a')=>({id,sourceId,windowId:'w1',publishedAt:stamp(d),availableAt:stamp(d),expectedFrom:day(from),expectedTo:day(to),sourceUrl:'https://example.org/'+id,sourceVersion:'v1'});
function packet(){return {format:'INVESTLAB_POLICY_TRANSITION_TIMING_LOCAL_V1',classification:'synthetic',design:{sources:['a','b'],windows:[{id:'w1',kind:'first-hold-after-hike',anchorAt:stamp(5),endAt:stamp(25)}]},forecasts:[forecast('a1',2,14,16),forecast('a2',4,10,14),forecast('b1',2,12,12,'b'),forecast('future',6,15,17)],decisions:[decision('h',1,[475,500],[500,525]),decision('hold',12,[500,525],[500,525]),decision('cut',20,[500,525],[475,500])]};}
const run=(p=packet(),asOf=stamp(30))=>reviewPolicyTransitionRevisions(p,{consent:true,asOf});
test('same decision paired improvement and wider interval reported separately',()=>{const x=run(),a=x.sources[0],r=a.audit[0];assert.equal(a.summary.pairedCount,1);assert.equal(r.declaredDecisionId,'hold');assert.equal(r.initial.signedOutsideDays,-2);assert.equal(r.latest.absoluteOutsideDays,0);assert.equal(a.summary.improved,1);assert.equal(a.summary.widened,1);assert.equal(a.summary.initial.hitRate,0);assert.equal(a.summary.latest.hitRate,1);assert.equal(a.byKind['first-cut'].initial.hitRate,null);assert.equal(x.actualForecastSkillVerified,false);assert.equal(x.modelEligible,false);});
test('single forecast not paired; no independent source ranking',()=>{const x=run();assert.equal(x.sources[1].coverage['no-distinct-revision'],1);assert.equal(x.sources[1].summary.pairedCount,0);assert.equal(x.sources[1].summary.latest.meanAbsoluteOutsideDays,null);assert.equal(x.crossSourceRankingComputed,false);});
test('unavailable revision and ambiguity exclude paired sample',()=>{const p=packet();p.forecasts[1].availableAt=stamp(6);assert.equal(run(p).sources[0].coverage['no-distinct-revision'],1);const q=packet();q.forecasts.push({...q.forecasts[0],id:'amb'});assert.equal(run(q).sources[0].coverage['ambiguous-initial'],1);});
test('pending and missing decisions never score; future forecast cannot leak',()=>{const p=packet(),before=run(p).sources[0].audit;p.forecasts.push(forecast('later',7,20,21));assert.deepEqual(run(p).sources[0].audit,before);assert.equal(run(p,stamp(24)).sources[0].coverage.pending,1);p.decisions[1].availableAt=null;assert.equal(run(p).sources[0].coverage['decision-unavailable'],1);});
test('worsening and unchanged absolute distance, no consent rejected',()=>{const p=packet();p.forecasts[0].expectedFrom=day(12);p.forecasts[0].expectedTo=day(12);p.forecasts[1].expectedFrom=day(15);p.forecasts[1].expectedTo=day(15);assert.equal(run(p).sources[0].summary.worsened,1);p.forecasts[0].expectedFrom=day(9);p.forecasts[0].expectedTo=day(9);assert.equal(run(p).sources[0].summary.unchanged,1);assert.throws(()=>reviewPolicyTransitionRevisions(packet(),{asOf:stamp(30)}));});
test('widening around an unchanged midpoint gains a hit without moving closer',()=>{
 const p=packet();p.forecasts[1]=forecast('a2',4,12,18);
 const a=run(p).sources[0];
 assert.equal(a.summary.gained,1);assert.equal(a.summary.gainedWider,1);
 assert.equal(a.summary.gainedWiderWithoutCloserMidpoint,1);
 assert.equal(a.byKind['first-hold-after-hike'].gained,1);
 assert.equal(a.audit[0].latest.midpointDistanceDays,3);
});
test('hit transitions partition every pair, retain half days and exclude unpaired forecasts',()=>{
 for(const [lo,hi,lo2,hi2,key] of [[11,12,12,13,'bothHit'],[9,10,14,15,'bothMiss'],[12,13,14,15,'lost'],[14,15,12,13,'gained']]){
  const p=packet();p.forecasts[0]=forecast('a1',2,lo,hi);p.forecasts[1]=forecast('a2',4,lo2,hi2);
  const [a,b]=run(p).sources;
  for(const {summary:m} of [a,b])assert.equal(m.gained+m.lost+m.bothHit+m.bothMiss,m.pairedCount);
  assert.equal(a.summary[key],1);assert.equal(b.summary[key],0);
  assert.equal(a.summary.gainedWider,0);
  assert.equal(a.audit[0].initial.midpointDistanceDays%1,0.5);
 }
});
test('a closer midpoint and a wider interval may coincide',()=>{
 const m=run().sources[0].summary;
 assert.equal(m.gainedWider,1);assert.equal(m.gainedWiderWithoutCloserMidpoint,0);
});
