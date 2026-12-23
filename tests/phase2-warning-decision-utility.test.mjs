import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewWarningDecisionUtility as review} from '../src/analysis/phase2-warning-decision-utility.mjs';
const h='a'.repeat(64),d=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
const opts={consent:true,asOf:'2024-02-01T00:00:00Z'};
const scenario={cashPct:50,delaySessions:1,feeBps:100,adverseFillBps:100};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
function fixture(){
 const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h})),windows=[],observations=[],issues=[];
 for(const [j,closes] of [[95,85,80,80,80],[105,110,115,120,120],[100,90,85,80,80],[100,100,100,100,100]].entries()){
  const i=j*6,anchor=d(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=closes.map((_,k)=>d(i+k+1));
  windows.push({anchor,issuedAt,inputAvailableThrough,sessions});
  observations.push({date:anchor,close:100,availableAt:inputAvailableThrough,sourceRef:'synthetic'});
  sessions.forEach((date,k)=>observations.push({date,close:closes[k],availableAt:date+'T21:00:00Z',sourceRef:'synthetic'}));
  models.forEach(m=>issues.push({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash:h,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:(m.id==='A'?[.8,.8,.1,.1]:[.8,.1,.8,.1])[j]}));
 }
 return {format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'historical-simulation',horizon:5,dropPct:10,decisionThreshold:.5,models,windows},observations,issues};
}
test('common sample, exact cost and net valuation, missed event and false warning opportunity cost',()=>{
 const r=review(fixture(),opts,scenario),[x,y]=r.rows,[a,b]=r.metrics;
 assert.equal(r.pairedCount,4);assert.deepEqual([a.tp,a.fp,a.tn,a.fn],[1,1,1,1]);assert.deepEqual([b.tp,b.fp,b.tn,b.fn],[2,0,2,0]);
 near(x.observedMoveToExecutionPct,-5);near(x.holdReturnPct,-20);near(x.models[0].costPct,.94525);near(x.models[0].scenarioReturnPct,-13.44525);near(x.models[0].deltaVsHoldPct,6.55475);
 near(y.models[0].deltaVsHoldPct,-8.54475);near(a.meanFalseWarningOpportunityCostPct,8.54475);
 near(r.rows[2].models[0].deltaVsHoldPct,0);assert.equal(a.executionBeforeHitCount,1);assert.equal(b.executionBeforeHitCount,2);
 assert.equal(r.actualEvaluatedWindows,0);assert.equal(r.actualOrders,false);assert.equal(r.modelPromotionAllowed,false);assert.equal(r.intradayGapVerified,false);
});
test('delay changes observed valuation; same or later first hit is not advance execution',()=>{
 const r=review(fixture(),opts,{...scenario,delaySessions:2,feeBps:0,adverseFillBps:0});
 assert.equal(r.rows[0].models[0].beforeFirstHit,false);assert.equal(r.rows[0].models[0].advanceSessions,0);near(r.rows[0].models[0].deltaVsHoldPct,2.5);
 assert.equal(r.metrics[0].executionBeforeHitCount,0);assert.equal(r.metrics[0].executionAtOrAfterHitCount,1);
 const z=review(fixture(),opts,{...scenario,delaySessions:3});assert.equal(z.rows[0].models[0].advanceSessions,-1);
});
test('missing forecast, missing outcome and incomplete period excluded equally, no imputation',()=>{
 const p=fixture();p.issues.shift();p.observations=p.observations.filter(o=>o.date!==d(8));
 const r=review(p,{...opts,asOf:d(23)+'T23:00:00Z'},scenario);
 assert.deepEqual(r.audit.map(x=>x.status),['missing-issue','missing-observation','paired','pending']);assert.equal(r.pairedCount,1);assert.equal(r.excludedCount,3);assert.equal(r.metrics[0].falseWarningCount,0);assert.equal(r.metrics[0].meanFalseWarningOpportunityCostPct,null);
});
test('zero conversion equals hold and no execution, no false opportunity cost claimed',()=>{
 const r=review(fixture(),opts,{...scenario,cashPct:0});
 for(const m of r.metrics){assert.equal(m.executedCount,0);near(m.meanDeltaVsHoldPct,0);assert.equal(m.meanFalseWarningOpportunityCostPct,null);}
});
test('reject same-day execution, bad costs, missing consent, or lookahead input',()=>{
 for(const s of [{delaySessions:0},{delaySessions:6},{delaySessions:1.5},{cashPct:101},{feeBps:-1},{adverseFillBps:Infinity}])assert.throws(()=>review(fixture(),opts,{...scenario,...s}));
 assert.throws(()=>review(fixture(),{...opts,consent:false},scenario));const p=fixture();p.plan.windows[0].inputAvailableThrough=d(1)+'T21:00:00Z';assert.throws(()=>review(p,opts,scenario));
});

test('first close, signed delay, adverse fill and fee reconcile on every paired row and mean',()=>{
 for(const delaySessions of [1,2,5]){
  const r=review(fixture(),opts,{...scenario,delaySessions});
  for(const row of r.rows)for(const x of row.models){
   near(x.firstGrossPct+x.delayEffectPct-x.fillLossPct-x.feePct,x.deltaVsHoldPct);
   near(x.fillLossPct+x.feePct,x.costPct);
   if(!x.warning||delaySessions===1)near(x.delayEffectPct,0);
  }
  for(const m of r.metrics)near(m.meanFirstGrossPct+m.meanDelayEffectPct-m.meanFillLossPct-m.meanFeePct,m.meanDeltaVsHoldPct);
 }
});
test('delay can help a false warning and reduce the benefit of a correct one',()=>{
 const [x,y]=review(fixture(),opts,{...scenario,delaySessions:2}).rows;
 near(x.models[0].delayEffectPct,-5);near(y.models[0].delayEffectPct,2.5);
 near(x.models[0].fillLossPct,.425);near(x.models[0].feePct,.42075);
});
test('decline then rebound separates temporary protection and lost upside from terminal results',()=>{
 const p=fixture();
 p.observations[5].close=115;
 const r=review(p,opts,{...scenario,feeBps:0,adverseFillBps:0});
 const x=r.rows[0],m=x.models[0];
 near(x.remainingDropPct,100*5/95);
 near(m.holdDrawdown,-20);near(m.cashDrawdown,-12.5);
 near(m.peakBenefit.points,7.5);assert.equal(m.peakBenefit.date,d(3));
 near(m.peakCost.points,10);assert.equal(m.peakCost.date,d(5));
 assert.equal(r.metrics[0].reversalCount,1);
 assert.equal(r.metrics[0].reboundCount,2);
});
test('no fresh lead after a hit even when price recovers, no inferred upside after terminal execution',()=>{
 const p=fixture();p.observations[3].close=110;
 const r=review(p,opts,{...scenario,delaySessions:3});
 assert.equal(r.rows[0].remainingDropPct,null);
 near(r.rows[0].models[0].cashDrawdown,Math.min(-15,100*((95-1.0945)/(110-1.0945)-1)));
 const last=review(p,opts,{...scenario,delaySessions:5});
 for(const row of last.rows)for(const m of row.models){
  assert.equal(m.peakCost,null);assert.equal(m.peakBenefit,null);
  if(!m.warning)near(m.cashDrawdown,m.holdDrawdown);
 }
});
test('fees alone are not a missed rally and inactive cash gives no benefit',()=>{
 const p=fixture();
 for(const o of p.observations.slice(1,6))o.close=100;
 const x=review(p,opts,scenario).rows[0].models[0];
 assert.equal(x.peakCost,null);near(x.cashDrawdown,-.995);
 for(const row of review(p,opts,{...scenario,cashPct:0}).rows)for(const m of row.models){
  assert.equal(m.peakCost,null);assert.equal(m.peakBenefit,null);near(m.holdDrawdown,m.cashDrawdown);
 }
});
import {utilityCaseRows} from '../src/analysis/phase2-warning-decision-utility.mjs';
test('case inspection partitions the selected model and preserves all comparators',()=>{
 const r=review(fixture(),opts,scenario);
 for(const m of r.metrics){
  for(const [kind,count] of [['hit',m.tp],['falseAlarm',m.fp],['missed',m.fn],['quiet',m.tn],['late',m.executionAtOrAfterHitCount],['rise',m.reboundCount],['reversal',m.reversalCount]]){
   const rows=utilityCaseRows(r,m.modelId,kind);
   assert.equal(rows.length,count);
   assert.ok(rows.every(x=>x.models.length===2));
  }
 }
 assert.throws(()=>utilityCaseRows(r,'unavailable','all'));
 assert.throws(()=>utilityCaseRows(r,'A','constructor'));
 assert.equal(r.rows.length,4);
});
