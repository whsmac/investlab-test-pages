import test from 'node:test';import assert from 'node:assert/strict';import {reviewWarningMultiHorizon} from '../src/analysis/phase2-warning-multihorizon.mjs';
const h='a'.repeat(64),d=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),opts={consent:true,asOf:d(31)+'T00:00:00Z'};
function fixture(horizon){
 const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h})),windows=[],observations=[],issues=[];
 for(const i of [0,15]){
  const anchor=d(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=Array.from({length:horizon},(_,k)=>d(i+k+1));
  windows.push({anchor,issuedAt,inputAvailableThrough,sessions});
  observations.push({date:anchor,close:100,availableAt:inputAvailableThrough,sourceRef:'fixture'});
  sessions.forEach((date,k)=>observations.push({date,close:k===0?120:k===3?96:k===7?80:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}));
  models.forEach(m=>issues.push({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash:h,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:m.id==='A'?.7:.1}));
 }
 return {format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon,dropPct:10,decisionThreshold:.5,models,windows},observations,issues};
}
test('902 common anchors compare horizons separately; anchor loss is not peak drawdown',()=>{
 const p=[fixture(10),fixture(5)],copy=JSON.stringify(p),r=reviewWarningMultiHorizon(p,opts);
 assert.equal(r.commonCount,2);assert.deepEqual(r.periods.map(x=>[x.horizon,x.metrics[0].tp,x.metrics[0].fp]),[[5,0,2],[10,2,0]]);
 const [a,b]=r.rows[0].periods;
 assert.ok(Math.abs(a.anchorLossPct-4)<1e-8);assert.ok(Math.abs(a.peakToTroughPct-20)<1e-8);
 assert.ok(Math.abs(b.anchorLossPct-20)<1e-8);assert.ok(Math.abs(b.peakToTroughPct-100/3)<1e-8);
 assert.equal(r.actualEvaluatedWindows,0);assert.equal(r.independentHorizonsVerified,false);assert.equal(JSON.stringify(p),copy);
});
test('902 missing issue and mismatched shared value or source do not enter common denominator',()=>{
 const a=fixture(5),b=fixture(10);b.issues.shift();b.observations.find(o=>o.date===d(16)).sourceRef='other';
 const r=reviewWarningMultiHorizon([a,b],opts);assert.equal(r.commonCount,0);assert.deepEqual(r.audit.map(x=>x.status),['not-paired','scope-mismatch']);
 assert.ok(r.periods.every(p=>p.metrics.every(m=>m.n===0&&m.brier===null)));
});
test('902 reject incompatible thresholds, mode, ticker, version or duplicate horizons',()=>{
 for(const mutate of [p=>p.plan.dropPct=9,p=>p.plan.mode='historical-simulation',p=>p.plan.ticker='SPX',p=>p.plan.decisionThreshold=.6,p=>{p.plan.models[0].version='v2';p.issues.filter(i=>i.modelId==='A').forEach(i=>i.modelVersion='v2');}]){
  const p=fixture(10);mutate(p);assert.throws(()=>reviewWarningMultiHorizon([fixture(5),p],opts));
 }
 assert.throws(()=>reviewWarningMultiHorizon([fixture(5),fixture(5)],opts));
 assert.throws(()=>reviewWarningMultiHorizon([fixture(5),fixture(10)],{...opts,consent:false}));
});

test('902 common plan coverage and exact session prefix are required',()=>{
 const a=fixture(5),b=fixture(10);a.plan.windows.pop();a.issues=a.issues.filter(i=>i.anchor===d(0));
 const w=b.plan.windows[0];w.sessions[0]=d(0)+'x';assert.throws(()=>reviewWarningMultiHorizon([a,b],opts));w.sessions[0]=d(1);
 const r=reviewWarningMultiHorizon([a,b],opts);assert.deepEqual(r.audit.map(x=>x.status),['common','missing-plan']);
 const c=fixture(5);c.plan.windows[0].sessions=[2,3,4,5,6].map(d);c.observations.push({date:d(6),close:100,availableAt:d(6)+'T21:00:00Z',sourceRef:'fixture'});
 const v=reviewWarningMultiHorizon([c,b],opts);assert.equal(v.audit[0].status,'scope-mismatch');
});

import {observedWarningLosses,countObservedLosses} from '../src/analysis/phase2-warning-multihorizon.mjs';
test('anchor thresholds exclude peak-only falls and include exact boundaries',()=>{
 const rows=[observedWarningLosses(100,[120,96]),observedWarningLosses(100,[95,90,85,80]),observedWarningLosses(100,[95,100])];
 assert.deepEqual(countObservedLosses(rows).map(t=>[t.threshold,t.n,t.fromAnchor,t.fromPeak]),[[5,3,2,3],[10,3,1,2],[15,3,1,2],[20,3,1,2]]);
 assert.throws(()=>observedWarningLosses(100,[101,null,89]));
});
test('a delayed model in one horizon excludes the same anchor in every timing subset',()=>{
 const a=fixture(5),b=fixture(10);b.issues[1].recordedAt=d(0)+'T22:00:01Z';
 const r=reviewWarningMultiHorizon([b,a],opts);
 assert.equal(r.commonCount,2);assert.equal(r.atIssueCount,1);
 for(const p of r.periods)assert.deepEqual(p.atIssueMetrics.map(m=>m.n),[1,1]);
 assert.deepEqual(r.periods.map(p=>p.thresholds[3].fromAnchor),[0,2]);
 a.plan.mode=b.plan.mode='historical-simulation';
 assert.equal(reviewWarningMultiHorizon([a,b],opts).atIssueCount,0);
});

test('a threshold exit is not full recovery, consecutive hits are one episode',()=>{
 const loss=observedWarningLosses(100,[90,89,91,90,100,90]);
 const p=loss.paths[1];
 assert.deepEqual([p.first,p.exit,p.recovered,p.recoveryWait],[1,3,5,4]);
 assert.deepEqual([p.entries,p.longest,p.hitCount,p.atEnd],[3,2,4,true]);
 const t=countObservedLosses([loss,observedWarningLosses(100,[110,99,90]),observedWarningLosses(100,[90,99]),observedWarningLosses(100,[100,110])])[1];
 assert.deepEqual([t.fromAnchor,t.exited,t.reentered,t.recovered,t.unresolved,t.atEnd],[3,2,1,1,2,2]);
});
test('only the observation prefix of each horizon may supply recovery dates',()=>{
 const a=fixture(5),b=fixture(10);
 for(const q of [a,b])for(const o of q.observations){
  if(o.date===d(5))o.close=90;
  if(o.date===d(6))o.close=95;
 }
 const [short,long]=reviewWarningMultiHorizon([b,a],opts).rows[0].periods.map(p=>p.paths[1]);
 assert.equal(short.firstDate,d(5));assert.equal(short.exitDate,null);assert.equal(short.recoveryDate,null);
 assert.equal(long.exitDate,d(6));assert.equal(long.recoveryDate,d(7));
 assert.equal(long.entries,2);
});
