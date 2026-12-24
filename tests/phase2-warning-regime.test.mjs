import test from 'node:test';import assert from 'node:assert/strict';
import {reviewLocalWarningRegimes} from '../src/analysis/phase2-warning-regime.mjs';
const h='a'.repeat(64),d=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),anchor=d(60),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=[61,62,63,64,65].map(d);
const opts={consent:true,asOf:'2024-04-01T00:00:00Z'};
function fixture(start=90,high=false){
 const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h}));
 const observations=Array.from({length:66},(_,i)=>{let close=i<=60?start+(100-start)*i/60:i===62?89:100;if(high&&i>=40&&i<60)close*=i%2?1.05:.95;return {date:d(i),close,availableAt:d(i)+'T21:00:00Z',sourceRef:'fixture'};});
 return {format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon:5,dropPct:10,decisionThreshold:.5,models,windows:[{anchor,issuedAt,inputAvailableThrough,sessions}]},observations,issues:models.map((m,i)=>({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash:h,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:i?.1:.7}))};
}
test('six environments with fixed trend and volatility rules',()=>{for(const [start,trend] of [[90,'UP'],[100,'SIDEWAYS'],[110,'DOWN']])for(const high of [false,true]){const r=reviewLocalWarningRegimes(fixture(start,high),opts);assert.equal(r.assignments[0].bucket,trend+'_'+(high?'HIGH':'LOWER'));assert.equal(r.segments.length,7);assert.equal(r.classifiedCount,1);assert.equal(r.unknownCount,0);}});
test('group metrics use same paired outcomes and count',()=>{const r=reviewLocalWarningRegimes(fixture(),opts),s=r.segments.find(x=>x.bucket==='UP_LOWER');assert.equal(s.n,1);assert.equal(s.metrics[0].tp,1);assert.equal(s.metrics[1].fn,1);assert.equal(s.metrics[0].meanLeadSessions,2);assert.deepEqual(s.metrics,r.base.metrics);assert.equal(r.segments.reduce((n,x)=>n+x.n,0),r.base.pairedCount);assert.equal(s.minimumSampleMet,false);});
test('insufficient and late history explicitly unknown without changing overall metrics',()=>{for(const late of [false,true]){const p=fixture();if(late)p.observations[10].availableAt=d(61)+'T21:00:00Z';else p.observations.shift();const r=reviewLocalWarningRegimes(p,opts);assert.equal(r.unknownCount,1);assert.equal(r.base.pairedCount,1);assert.equal(r.assignments[0].reason,late?'late-history':'insufficient-history');assert.equal(r.segments.at(-1).metrics[0].tp,1);}});
test('future outcomes cannot change classification; incomplete samples not inserted',()=>{const p=fixture(),a=reviewLocalWarningRegimes(p,opts);p.observations[62].close=120;const b=reviewLocalWarningRegimes(p,opts);assert.deepEqual(a.assignments,b.assignments);assert.notEqual(a.base.eventCount,b.base.eventCount);p.issues.pop();const c=reviewLocalWarningRegimes(p,opts);assert.equal(c.assignments.length,0);assert.equal(c.segments.reduce((n,x)=>n+x.n,0),0);});
test('research flags and simulation mode are preserved',()=>{const p=fixture();p.plan.mode='historical-simulation';const r=reviewLocalWarningRegimes(p,opts);assert.equal(r.base.mode,'historical-simulation');assert.equal(r.regimePredictionAccuracy,null);assert.equal(r.actualEvaluatedWindows,0);assert.equal(r.calendarVerified,false);assert.equal(r.modelPromotionAllowed,false);});
function extendPlan(p,i){
 const anchor=d(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z';
 const sessions=[1,2,3,4,5].map(n=>d(i+n));
 p.plan.windows.push({anchor,issuedAt,inputAvailableThrough,sessions});
 for(const date of [anchor,...sessions])if(!p.observations.some(x=>x.date===date))p.observations.push({date,close:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'});
 p.issues.push(...p.issues.slice(0,2).map(x=>({...x,anchor,issuedAt,recordedAt:issuedAt,inputAvailableThrough})));
}
test('25-55 adjacent windows isolate volatility and preserve original evaluation counts',()=>{
 const p=fixture();extendPlan(p,65);
 const r=reviewLocalWarningRegimes(p,opts);
 assert.equal(r.changes.rows[0].kind,'volatility');
 assert.equal(r.changes.rows[0].anchor,d(65));
 assert.equal(r.base.pairedCount,2);
 assert.equal(r.actualEvaluatedWindows,0);
 assert.equal(r.modelPromotionAllowed,false);
});
test('25-55 missing, late and noncontiguous plans never bridge a classification gap',()=>{
 const p=fixture();extendPlan(p,65);extendPlan(p,70);
 p.issues=p.issues.filter(x=>x.anchor!==d(65));
 const r=reviewLocalWarningRegimes(p,opts);
 assert.equal(r.classifiedCount,2);
 assert.equal(r.changes.counts.blocked,2);
 assert.equal(r.changes.rows[1].from.status,'missing-issue');
 const q=fixture();extendPlan(q,66);
 assert.equal(reviewLocalWarningRegimes(q,opts).changes.counts.blocked,1);
 const late=fixture();extendPlan(late,65);
 late.observations[0].availableAt=d(61)+'T21:00:00Z';
 assert.equal(reviewLocalWarningRegimes(late,opts).changes.counts.blocked,1);
});
test('25-55 trend, simultaneous and unchanged classifications have separate counts',()=>{
 for(const [start,high,kind] of [[90,false,'trend'],[90,true,'both'],[100,false,'same']]){
  const p=fixture(start);
  p.observations[5].close=100;
  if(!high)p.observations[62].close=100;
  extendPlan(p,65);
  const {changes}=reviewLocalWarningRegimes(p,opts);
  assert.equal(changes.counts[kind],1);
  assert.equal(Object.values(changes.counts).reduce((a,b)=>a+b),1);
 }
});
