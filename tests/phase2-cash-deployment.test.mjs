import test from 'node:test';import assert from 'node:assert/strict';
import {compareCashDeployment} from '../src/analysis/phase2-cash-deployment.mjs';
const base={total:1000,cash:200,initialPrice:100};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
test('two drawdowns, staged cash and recovery, no transaction or model eligibility',()=>{
 const r=compareCashDeployment({...base,steps:[{returnFromStartPct:-20,reservePct:50},{returnFromStartPct:-50,reservePct:50},{returnFromStartPct:0,reservePct:0}]});
 near(r.finalUnits,11.25);near(r.finalValue,1125);near(r.remainingCash,0);near(r.controlValue,1000);near(r.rows[0].value,840);near(r.rows[1].value,562.5);near(r.maxDrawdownPct,-43.75);near(r.controlMaxDrawdownPct,-40);assert.equal(r.actualOrders,false);assert.equal(r.modelEligible,false);
});
test('rising path explicitly shows cash opportunity cost against fully invested baseline',()=>{
 const r=compareCashDeployment({...base,steps:[{returnFromStartPct:20,reservePct:0},{returnFromStartPct:50,reservePct:0}]});near(r.finalValue,1400);near(r.fullyInvestedValue,1500);near(r.remainingCash,200);near(r.maxDrawdownPct,0);
});
test('no cash, all cash and no mutation of inputs',()=>{
 const steps=Object.freeze([Object.freeze({returnFromStartPct:-20,reservePct:100}),Object.freeze({returnFromStartPct:0,reservePct:0})]);const a=compareCashDeployment({...base,cash:0,steps}),b=compareCashDeployment({...base,cash:1000,steps});near(a.finalValue,1000);near(b.finalValue,1250);near(b.finalUnits,12.5);assert.equal(steps[0].reservePct,100);
});
test('reject impossible prices, excessive deployment and unknown inputs',()=>{
 for(const steps of [[{returnFromStartPct:-100,reservePct:10}],[{returnFromStartPct:0,reservePct:101}],[{returnFromStartPct:0,reservePct:60},{returnFromStartPct:1,reservePct:60}],[{returnFromStartPct:null,reservePct:0}],[]])assert.throws(()=>compareCashDeployment({...base,steps}));
 assert.throws(()=>compareCashDeployment({...base,cash:1001,steps:[{returnFromStartPct:0,reservePct:0}]}));
});

test('396-397 explicit final unit and value differences across three strategies',()=>{
 const r=compareCashDeployment({...base,steps:[{returnFromStartPct:-20,reservePct:50},{returnFromStartPct:-50,reservePct:50},{returnFromStartPct:0,reservePct:0}]});
 assert.equal(r.recoveredInitialPrice,true);assert.deepEqual(r.comparisons.map(x=>x.strategy),['staged','cash-held','fully-invested']);
 assert.deepEqual(r.comparisons.map(x=>x.units),[11.25,8,10]);
 assert.deepEqual(r.comparisons.map(x=>x.value),[1125,1000,1000]);
 near(r.comparisons[0].unitDifferenceVsFullyInvested,1.25);near(r.comparisons[0].unitDifferenceVsCashHeld,3.25);
 near(r.comparisons[0].valueDifferenceVsFullyInvested,125);
 const down=compareCashDeployment({...base,steps:[{returnFromStartPct:-50,reservePct:50}]});assert.equal(down.recoveredInitialPrice,false);
 const up=compareCashDeployment({...base,steps:[{returnFromStartPct:50,reservePct:0}]});near(up.comparisons[0].valueDifferenceVsFullyInvested,-100);assert.equal(up.recoveredInitialPrice,true);
 for(const x of [r,down,up])for(const c of x.comparisons)near(c.value,c.units*x.rows.at(-1).price+c.remainingCash);
});

test('808 remaining cash and optional target quantity at each staged decline without modifying path',()=>{
 const steps=[{returnFromStartPct:-20,reservePct:50},{returnFromStartPct:-50,reservePct:50},{returnFromStartPct:0,reservePct:0}];
 const r=compareCashDeployment({...base,steps,targetUnits:12}),[a,b,c]=r.rows;
 near(a.maxAdditionalUnits,1.25);near(a.targetGap,2.75);near(a.targetCashNeeded,220);near(a.targetCashShortfall,120);assert.equal(a.targetReachableAtStepPrice,false);
 near(b.maxAdditionalUnits,0);near(b.targetGap,.75);near(b.targetCashNeeded,37.5);near(b.targetCashShortfall,37.5);near(c.targetCashShortfall,75);assert.equal(c.targetMet,false);
 const z=compareCashDeployment({...base,steps,targetUnits:10});near(z.rows[0].targetGap,.75);near(z.rows[0].targetCashNeeded,60);near(z.rows[0].targetCashShortfall,0);assert.equal(z.rows[0].targetReachableAtStepPrice,true);assert.equal(z.rows[1].targetMet,true);near(z.finalValue,r.finalValue);near(z.finalUnits,r.finalUnits);
 const n=compareCashDeployment({...base,steps});assert.equal(n.targetUnits,null);assert.equal(n.rows[0].targetGap,null);assert.equal(n.rows[0].targetReachableAtStepPrice,null);near(n.finalValue,r.finalValue);
 for(const targetUnits of [-1,Infinity,NaN,'10'])assert.throws(()=>compareCashDeployment({...base,steps,targetUnits}));
});
const recoverPath=points=>compareCashDeployment({...base,steps:points.map(([returnFromStartPct,reservePct=0])=>({returnFromStartPct,reservePct}))});
test('touch after decline, purchase on recovery and subsequent rebreak',()=>{
 const a=recoverPath([[-20,50],[0,50]]);
 const b=recoverPath([[-20,50],[0,50],[10],[0],[-5]]);
 assert.deepEqual(a.recoveries,b.recoveries);
 assert.equal(b.unrecoveredFrom,5);
 const [x]=b.recoveries;
 near(x.priorUnits,9.25);near(x.added,1);near(x.units,10.25);
 near(x.value,1025);near(x.vsFull,25);near(x.lots[1].profit,0);
});
test('initial rise is not recovery and multiple recoveries use cumulative lot effects',()=>{
 assert.deepEqual(recoverPath([[5],[0],[12]]).recoveries,[]);
 const x=recoverPath([[10,25],[-50,25],[5],[-10,25],[-5],[0,25]]);
 assert.deepEqual(x.recoveries.map(r=>[r.below,r.step]),[[2,3],[4,6]]);
 assert.equal(x.unrecoveredFrom,null);
 for(const r of x.recoveries){
  near(r.lots.reduce((a,b)=>a+b.profit,0),r.vsCash);
  near(r.unitsVsFull*r.price+r.cash,r.vsFull);
  assert.ok(r.lots[0].profit<0);
 }
});
test('price recovery and principal recovery can differ',()=>{
 const r=recoverPath([[100,100],[-10],[0]]).recoveries[0];
 assert.equal(r.value,900);assert.equal(r.vsCash,-100);
});
const study=(points,options={})=>compareCashDeployment({...base,targetUnits:10,goalPct:12.5,lossLimitPct:30,
 steps:points.map(([returnFromStartPct,reservePct=0])=>({returnFromStartPct,reservePct})),...options}).objectives;
test('quantity at trough precedes value recovery, earlier limit breach remains',()=>{
 const [s,c,f]=study([[-20,50],[-50,50],[0]]);
 assert.deepEqual([s.firstQuantity,s.firstJoint,s.firstBreach,s.firstQualified],[2,3,2,null]);
 assert.equal(s.trace[2].principal,false);assert.equal(s.trace[3].within,false);
 assert.equal(c.firstQuantity,null);assert.equal(f.firstQuantity,0);
});
test('same-step conjunction, loss and return, prefix unchanged',()=>{
 const path=[[20],[-20,100],[20],[-10],[20]];
 const [s]=study(path,{lossLimitPct:100});
 assert.deepEqual([s.firstGain,s.firstQuantity,s.firstJoint,s.firstLost,s.firstQualified],[1,2,3,4,3]);
 assert.equal(s.trace.at(-1).qualified,true);
 assert.deepEqual(s.trace.slice(0,4),study(path.slice(0,3),{lossLimitPct:100})[0].trace);
});
test('optional goals differ from zero, equality at start and at loss boundary',()=>{
 const [s]=study([[-25],[0]],{targetUnits:8,goalPct:0,lossLimitPct:20});
 assert.equal(s.firstQualified,0);assert.equal(s.firstBreach,null);
 const [x]=study([[0]],{goalPct:null,lossLimitPct:null});
 assert.equal(x.trace[1].joint,null);assert.equal(x.trace[1].within,null);
 for(const o of [{goalPct:NaN},{goalPct:-1},{lossLimitPct:101}])assert.throws(()=>study([[0]],o));
});
