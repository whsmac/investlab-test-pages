import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCompletedWaveBars,analyzeMultiTimeframeWaves} from '../src/analysis/wave-timeframes.mjs';
import {researchImpulseCandidates} from '../src/analysis/wave-impulse.mjs';
const dates=['2024-01-02','2024-01-03','2024-01-04','2024-01-05','2024-01-08','2024-01-09','2024-01-10','2024-01-11','2024-01-12','2024-01-16','2024-01-17','2024-01-18','2024-01-19','2024-01-22','2024-01-23','2024-01-24','2024-01-25','2024-01-26','2024-01-29','2024-01-30','2024-01-31','2024-02-01','2024-02-02','2024-02-05','2024-02-06'];
const inp=(v,n=v.length,cal=dates)=>({ticker:'NDX',calendarSessions:cal,asOf:cal[n-1],rows:v.slice(0,n).map((close,i)=>({date:cal[i],close}))});
test('week uses scheduled last trading session, excludes left and unfinished week',()=>{
 const v=dates.map((_,i)=>100+i);
 const x=buildCompletedWaveBars(inp(v,10),'WEEK');
 assert.deepEqual(x.rows,[{date:'2024-01-12',close:108}]);
 assert.equal(x.buckets[0].status,'LEFT_BOUNDARY_UNKNOWN');
 assert.equal(x.buckets.at(-1).status,'PERIOD_NOT_CONFIRMED_COMPLETE');
 const y=buildCompletedWaveBars(inp(v,9),'WEEK');assert.deepEqual(y.rows,x.rows);
});
test('missing intraperiod data makes whole bucket null and resets waves',()=>{
 const v=dates.map((_,i)=>100+i);v[5]=null;
 const x=analyzeMultiTimeframeWaves(inp(v,19));
 const w=x.frames[1];assert.equal(w.barAudit[1].status,'MISSING_SESSION');
 assert.equal(w.scales[0].missingCount,1);
 assert.equal(w.durationUnit,'completed expected bars');assert.equal(x.modelEligible,false);
});
test('month end requires next calendar bucket; excludes first month',()=>{
 const cal=['2023-12-29',...dates,'2024-02-29','2024-03-01'];
 const v=cal.map((_,i)=>100+i);
 const x=buildCompletedWaveBars(inp(v,22,cal),'MONTH');
 assert.deepEqual(x.rows,[{date:'2024-01-31',close:121}]);
 const y=buildCompletedWaveBars(inp(v,22,cal.slice(0,22)),'MONTH');assert.equal(y.rows.length,0);
});
test('future prices cannot enter timeframe calculation; earlier complete buckets invariant',()=>{
 const v=dates.map((_,i)=>100+i);
 const a=buildCompletedWaveBars(inp(v,9),'WEEK'),b=buildCompletedWaveBars(inp(v,19),'WEEK');
 assert.deepEqual(b.rows.slice(0,a.rows.length),a.rows);
 assert.throws(()=>buildCompletedWaveBars({...inp(v,9),rows:inp(v,10).rows},'WEEK'));
});
test('ordinary upward impulse structure and conditional invalidation',()=>{
 const v=[100,120,110,150,130,165,150];
 const x=researchImpulseCandidates(inp(v));
 const complete=x.candidates.find(c=>c.frame==='DAY'&&c.thresholdPct===5&&c.completedLegs===5);
 assert.ok(complete);assert.equal(complete.direction,'UP');assert.equal(complete.availableDate,dates[6]);assert.equal(complete.probability,null);
 const y=researchImpulseCandidates(inp([100,120,110,150,119]));
 const invalid=y.candidates.find(c=>c.frame==='DAY'&&c.thresholdPct===5&&c.completedLegs===3);
 assert.ok(invalid);assert.equal(invalid.status,'INVALIDATED');assert.equal(invalid.breachKnownDate,dates[4]);
 assert.equal(x.modelEligible,false);
});
test('reject overlapping wave four and shortest wave three as five-leg ordinary impulse',()=>{
 for(const v of [[100,120,110,150,119,165,150],[100,130,115,140,133,180,160]]){
  const x=researchImpulseCandidates(inp(v));
  assert.ok(!x.candidates.some(c=>c.frame==='DAY'&&c.thresholdPct===3&&c.completedLegs===5));
 }
});
test('downward impulse mirrors inequalities; missing current close yields no daily candidates',()=>{
 const v=[200,170,185,140,160,125,140];
 const x=researchImpulseCandidates(inp(v));
 assert.ok(x.candidates.some(c=>c.frame==='DAY'&&c.thresholdPct===5&&c.completedLegs===5&&c.direction==='DOWN'));
 const y=researchImpulseCandidates(inp([...v,null]));
 assert.ok(!y.candidates.some(c=>c.frame==='DAY'));
});
