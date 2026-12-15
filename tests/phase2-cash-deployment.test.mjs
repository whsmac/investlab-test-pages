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
