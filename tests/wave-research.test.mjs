import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeWaves,analyzeWaveScales} from '../src/analysis/wave-research.mjs';
const dates=['2024-01-02','2024-01-03','2024-01-04','2024-01-05','2024-01-08','2024-01-09','2024-01-10','2024-01-11','2024-01-12','2024-01-16','2024-01-17','2024-01-18'];
const values=[100,106,110,108,104,98,103,108,101,95,100,106];
const input=(v=values,n=v.length)=>({ticker:'NDX',calendarSessions:dates,asOf:dates[n-1],rows:v.slice(0,n).map((close,i)=>({date:dates[i],close}))});
test('confirmation is delayed and never backdated',()=>{
 const r=analyzeWaves(input(values,5));
 assert.deepEqual(r.active.pivots.map(p=>[p.kind,p.date,p.confirmedDate]),[['LOW',dates[0],dates[1]],['HIGH',dates[2],dates[4]]]);
 assert.equal(r.active.pivots[1].confirmationLagSessions,2);
 assert.equal(r.active.provisional.confirmedDate,null);
 assert.equal(r.active.legs[0].confirmedDate,dates[4]);
 assert.equal(r.modelEligible,false);assert.equal(r.alertsEnabled,false);
});
test('every prior confirmed pivot is invariant under later observations',()=>{
 const full=analyzeWaves(input()).active.pivots;
 for(let n=1;n<=values.length;n++){
  const p=analyzeWaves(input(values,n)).active.pivots;
  assert.deepEqual(p,full.filter(x=>x.confirmedIndex<n));
 }
});
test('missing expected session breaks continuity, no bridging or stale active signal',()=>{
 const v=[100,106,110,null,104,98,103,null];
 const r=analyzeWaves(input(v));assert.equal(r.missingCount,2);
 assert.equal(r.active,null);assert.equal(r.segments.length,2);
 assert.equal(r.segments[0].endDate,dates[2]);
 assert.equal(r.segments[1].startDate,dates[4]);
 assert.ok(r.segments.every(s=>s.legs.every(l=>l.startDate>=s.startDate&&l.endDate<=s.endDate)));
});
test('future rows, absent sessions, invalid dates and invalid close rejected',()=>{
 for(const patch of [{asOf:dates[4]},{rows:input().rows.filter((_,i)=>i!==3)},{calendarSessions:[...dates].reverse()},{rows:input().rows.map((r,i)=>i===3?{...r,close:0}:r)},{thresholdPct:4},{ticker:'TQQQ'}])assert.throws(()=>analyzeWaves({...input(),...patch}));
});
test('fixed scales and descriptive leg comparison, no inferred probability',()=>{
 const r=analyzeWaveScales(input());assert.deepEqual(r.map(x=>x.thresholdPct),[3,5,10]);
 const mid=r[1].active;assert.ok(Math.abs(mid.comparisons.up.amplitudeRatio-((108/98-1)/(110/100-1)))<1e-12);assert.ok(mid.comparisons.down.amplitudeRatio>0);
 assert.equal(mid.comparisons.up.availableDate,mid.comparisons.up.latest.confirmedDate);
 assert.ok(r.every(x=>x.modelEligible===false&&x.firstAvailableVerified===false));
});
test('flat and exact-threshold data have deterministic endpoints',()=>{
 const flat=analyzeWaves(input([100,100,100]));assert.equal(flat.active.direction,'undetermined');assert.equal(flat.active.pivots.length,0);
 const x=analyzeWaves(input([100,105,105,99.75]));assert.equal(x.active.pivots[1].date,dates[1]);assert.equal(x.active.pivots[1].confirmedDate,dates[3]);
});
