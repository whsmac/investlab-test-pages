import test from 'node:test';import assert from 'node:assert/strict';
import {compareAllocationStrategies,compareAllocationFeeSensitivity,compareAllocationFeePaths,describeMixedAllocation,describeCashReserveFormation,describeAllocationGoalFit,STRATEGY_IDS} from '../src/analysis/phase2-allocation-strategies.mjs';
const p=(growth,defensive=0,leveraged=0)=>({growth,defensive,leveraged});
const input={ticker:'NDX',baseDate:'2024-01-31',months:3,assets:p(600,100,100),cash:200,reserveFloor:100,goalPct:5,lossLimitPct:30,buyAsset:'growth',plan:[0,0,0],scenarios:{optimistic:[p(20),p(30),p(40)],base:[p(-20),p(-50),p(0)],pessimistic:[p(-20),p(-50),p(-60)]}};
const config={fixedCashPct:20,riskCashPct:{low:10,neutral:20,high:50},riskStates:{optimistic:['unknown','unknown','unknown'],base:['low','unknown','high'],pessimistic:['high','high','high']},dipThresholds:[15,40],mixWeights:{growth:40,defensive:30,leveraged:10,cash:20},rebalanceEvery:1};
const get=(r,path,strategy)=>r.results.find(x=>x.scenario===path).strategies.find(x=>x.strategy===strategy);
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
test('six strategies share the same initial wealth; observed path, floor and prior dip execution',()=>{
 const r=compareAllocationStrategies(input,config);assert.equal(r.results.length,3);assert.deepEqual(r.results[0].strategies.map(x=>x.strategy),STRATEGY_IDS);
 const h=get(r,'base','hold'),d=get(r,'base','dip-staged');eq(h.finalValue,1000);eq(d.finalValue,1050);eq(d.differenceVsHold,50);eq(d.rows[0].purchase,0);eq(d.rows[1].purchase,50);eq(d.rows[2].purchase,50);eq(d.rows[1].priorDrawdownPct,20);eq(d.rows[2].priorDrawdownPct,50);eq(d.remainingCash,100);assert.equal(d.goalMet,true);
 const f=get(r,'base','fixed-cash');eq(f.rows[0].cashPct,20);eq(f.rows[1].cashPct,20);
 const m=get(r,'base','mixed'),q=get(r,'base','periodic');eq(m.finalValue,1000);assert.notEqual(q.finalValue,m.finalValue);
 for(const s of r.results)for(const x of s.strategies)for(const a of x.rows){eq(a.value,a.cash+Object.values(a.values).reduce((a,b)=>a+b,0));assert.ok(a.cash>=0);assert.ok(a.availableToBuy>=0);}
 assert.equal(r.actualRiskLinked,false);assert.equal(r.actualOrders,false);assert.equal(r.intraperiodDrawdownKnown,false);
});
test('risk hypotheses apply only on next point, unknown maintains holdings, suffix cannot change earlier outputs',()=>{
 const r=compareAllocationStrategies(input,config),x=get(r,'base','risk-cash');eq(x.rows[0].cash,100);assert.equal(x.rows[1].action,'unknown-skip');eq(x.rows[1].cash,100);eq(x.rows[2].cashPct,50);
 const unknown=get(r,'optimistic','risk-cash');eq(unknown.finalValue,get(r,'optimistic','hold').finalValue);
 const changed={...input,scenarios:{...input.scenarios,base:[...input.scenarios.base.slice(0,2),p(-70)]}};
 const later=compareAllocationStrategies(changed,config);for(const id of STRATEGY_IDS)assert.deepEqual(get(later,'base',id).rows.slice(0,2),get(r,'base',id).rows.slice(0,2));
});
test('guards invalid configs and zero-price assets; impossible floor is shown not borrowed',()=>{
 assert.throws(()=>compareAllocationStrategies(input,{...config,mixWeights:{...config.mixWeights,cash:19}}));assert.throws(()=>compareAllocationStrategies(input,{...config,dipThresholds:[40,15]}));assert.throws(()=>compareAllocationStrategies(input,{...config,riskCashPct:{low:60,neutral:20,high:50}}));
 const z={...input,assets:p(800),reserveFloor:200,scenarios:{...input.scenarios,base:[p(-100,-100,-100),p(-100,-100,-100),p(-100,-100,-100)]}};
 const r=compareAllocationStrategies(z,config);for(const s of r.results.find(x=>x.scenario==='base').strategies)for(const a of s.rows)assert.ok(Number.isFinite(a.value)&&a.cash>=0);
 const short={...input,assets:p(800),reserveFloor:200,cash:200,scenarios:{...input.scenarios,base:[p(-90),p(-95),p(-99)]}};
 const c={...config,mixWeights:{growth:100,defensive:0,leveraged:0,cash:0}};
 assert.equal(get(compareAllocationStrategies(short,c),'base','mixed').rows[0].floorShortfall,0);
});

test('384-385 gross turnover separates initial allocation from later trades',()=>{
 const r=compareAllocationStrategies(input,config);
 for(const scenario of r.results)for(const s of scenario.strategies){
  eq(s.subsequentTurnover,s.rows.reduce((a,x)=>a+x.turnover,0));
  eq(s.totalTurnover,s.initialTurnover+s.subsequentTurnover);
  assert.ok(s.initialTurnover>=0&&s.subsequentTurnover>=0);
 }
 eq(get(r,'base','hold').totalTurnover,0);
 eq(get(r,'base','mixed').initialTurnover,400);
 eq(get(r,'base','mixed').subsequentTurnover,0);
 eq(get(r,'base','dip-staged').initialTurnover,0);
 eq(get(r,'base','dip-staged').subsequentTurnover,100);
 assert.equal(r.turnoverBasis,'gross-risk-asset-buy-plus-sell-not-net-cash');
 assert.equal(r.transactionCostsIncluded,false);
 assert.equal(r.actualOrders,false);
});

test('386-387 static fee sensitivity deducts gross trading cost but does not claim adjusted path or drawdown',()=>{
 const gross=compareAllocationStrategies(input,config);
 const z=compareAllocationFeeSensitivity(input,config,{feePct:0,consent:true});
 const r=compareAllocationFeeSensitivity(input,config,{feePct:2,consent:true});
 for(const path of r.results)for(const x of path.strategies){
  const g=get(gross,path.scenario,x.strategy);
  eq(x.estimatedFee,g.totalTurnover*.02);eq(x.terminalAfterFee,g.finalValue-x.estimatedFee);
  eq(x.initialFee+x.laterFee,x.estimatedFee);eq(x.terminalReturnPct,100*(x.terminalAfterFee/gross.total-1));
  eq(get(z,path.scenario,x.strategy).terminalAfterFee,g.finalValue);
 }
 eq(get(r,'base','mixed').initialFee,8);eq(get(r,'base','dip-staged').laterFee,2);
 eq(get(r,'base','hold').estimatedFee,0);
 assert.equal(r.feeAdjustedPath,null);assert.equal(r.feeAdjustedDrawdown,null);assert.equal(r.feeAdjustedCash,null);
 assert.equal(r.actualFees,false);assert.equal(r.actualOrders,false);assert.equal(r.modelEligible,false);
 for(const feePct of [-1,5.01,NaN,null])assert.throws(()=>compareAllocationFeeSensitivity(input,config,{feePct,consent:true}));
 assert.throws(()=>compareAllocationFeeSensitivity(input,config,{feePct:1}));
});

test('388-389 cost-aware path conserves funds at every trade and agrees at zero fee',()=>{
 const gross=compareAllocationStrategies(input,config),z=compareAllocationFeePaths(input,config,{feePct:0,consent:true}),r=compareAllocationFeePaths(input,config,{feePct:2,consent:true});
 for(const path of r.results)for(const s of path.strategies){
  const g=get(gross,path.scenario,s.strategy),zero=get(z,path.scenario,s.strategy);
  for(const k of ['finalValue','maxDrawdownPct','remainingCash','totalTurnover'])eq(zero[k],g[k]);
  eq(s.initialValue+s.initialFee,r.total);eq(s.totalFee,s.totalTurnover*.02);
  eq(s.totalFee,s.initialFee+s.rows.reduce((a,x)=>a+x.fee,0));
  eq(s.subsequentFee,s.rows.reduce((a,x)=>a+x.fee,0));
  for(const x of s.rows){eq(x.value,x.cash+Object.values(x.values).reduce((a,b)=>a+b,0));eq(x.fee,x.turnover*.02);assert.ok(x.cash>=-1e-8);assert.ok(x.availableToBuy>=0);}
 }
 const d=get(r,'base','dip-staged');
 eq(d.rows[1].purchase,50);eq(d.rows[2].purchase,49/1.02);eq(d.remainingCash,100);eq(d.finalValue,1000+49/1.02);
 eq(get(r,'base','hold').totalFee,0);
 const m=get(r,'base','mixed');assert.ok(m.initialFee>0);eq(m.initialCash,m.initialValue*.2);
 assert.equal(r.transactionCostsIncluded,true);assert.equal(r.actualOrders,false);assert.equal(r.intraperiodDrawdownKnown,false);
 assert.throws(()=>compareAllocationFeePaths(input,config,{feePct:1}));assert.throws(()=>compareAllocationFeePaths(input,config,{feePct:6,consent:true}));
});
test('388-389 fee-aware zero-price and unattainable cash floor do not borrow',()=>{
 const z={...input,assets:p(800),reserveFloor:200,scenarios:{...input.scenarios,base:[p(-100,-100,-100),p(-100,-100,-100),p(-100,-100,-100)]}};
 const r=compareAllocationFeePaths(z,config,{feePct:5,consent:true});
 for(const s of r.results.find(x=>x.scenario==='base').strategies)for(const x of s.rows){assert.ok(Number.isFinite(x.value)&&x.cash>=-1e-8);assert.ok(x.floorShortfall>=0);}
});

test('807 direct initial allocation and final asset contribution comparison across three identical paths',()=>{
 const r=compareAllocationStrategies(input,config),m=describeMixedAllocation(r,config.mixWeights);
 assert.equal(m.initialTotalHold,1000);assert.equal(m.initialTotalMixed,1000);assert.equal(m.initial.length,4);assert.equal(m.paths.length,3);
 assert.deepEqual(m.initial.find(x=>x.asset==='growth'),{asset:'growth',requestedMixedPct:40,holdAmount:600,mixedAmount:400,holdPct:60,mixedPct:40});
 assert.deepEqual(m.initial.find(x=>x.asset==='defensive'),{asset:'defensive',requestedMixedPct:30,holdAmount:100,mixedAmount:300,holdPct:10,mixedPct:30});
 const optimistic=m.paths.find(x=>x.scenario==='optimistic');eq(optimistic.holdValue,1240);eq(optimistic.mixedValue,1160);eq(optimistic.difference,-80);eq(optimistic.groups.find(x=>x.asset==='growth').difference,-280);eq(optimistic.groups.find(x=>x.asset==='defensive').difference,200);
 eq(m.paths.find(x=>x.scenario==='pessimistic').difference,120);
 for(const path of m.paths){eq(path.groups.reduce((n,x)=>n+x.difference,0),path.difference);eq(path.groups.reduce((n,x)=>n+x.hold,0),path.holdValue);eq(path.groups.reduce((n,x)=>n+x.mixed,0),path.mixedValue);}
 assert.equal(m.transactionCostsIncluded,false);assert.equal(m.actualHoldings,false);assert.equal(m.modelEligible,false);
});
test('807 minimum cash overrides requested weights explicitly; zero and fee-adjusted initial allocations conserved',()=>{
 const higher={...input,assets:p(500,100,100),cash:300,reserveFloor:300};
 const q=describeMixedAllocation(compareAllocationStrategies(higher,config),config.mixWeights);
 const cash=q.initial.find(x=>x.asset==='cash');eq(cash.requestedMixedPct,20);eq(cash.mixedPct,30);eq(cash.mixedAmount,300);eq(q.initial.find(x=>x.asset==='growth').mixedPct,35);eq(q.initial.reduce((n,x)=>n+x.mixedPct,0),100);
 const allCash={...config,mixWeights:{growth:0,defensive:0,leveraged:0,cash:100}};
 const z=describeMixedAllocation(compareAllocationStrategies(input,allCash),allCash.mixWeights);eq(z.initial.find(x=>x.asset==='cash').mixedAmount,1000);for(const x of z.paths)eq(x.mixedValue,1000);
 const fees=compareAllocationFeePaths(input,config,{feePct:2,consent:true});const f=describeMixedAllocation(fees,config.mixWeights);assert.equal(f.transactionCostsIncluded,true);assert.ok(f.initialTotalMixed<f.initialTotalHold);eq(f.initial.reduce((n,x)=>n+x.mixedAmount,0),f.initialTotalMixed);
});

test('809 rising price checkpoints distinguish cash reserve formation against unchanged hold; no causal signal',()=>{
 const r=compareAllocationStrategies(input,config),d=describeCashReserveFormation(r),q=d.paths.find(x=>x.scenario==='optimistic');
 eq(q.holdInitialCash,200);eq(q.fixedInitialCash,200);assert.equal(q.observedRisingChecks,3);assert.equal(q.observedRisingReserveChecks,3);
 const first=q.rows[0];eq(first.selectedAssetChangePct,20);eq(first.preTradeValueChange,120);eq(first.cashBefore,200);eq(first.cashAfter,224);eq(first.cashChange,24);eq(first.holdCash,200);eq(first.fixedValue,1120);eq(first.holdValue,1120);assert.equal(first.risingReserveObserved,true);
 const down=d.paths.find(x=>x.scenario==='pessimistic');assert.equal(down.observedRisingChecks,0);assert.equal(down.observedRisingReserveChecks,0);assert.ok(down.rows.every(x=>!x.risingReserveObserved));eq(down.rows[0].cashAfter,176);
 assert.equal(d.actualMarketRegime,null);assert.equal(d.actualRiskLinked,false);assert.equal(d.modelEligible,false);assert.equal(d.transactionCostsIncluded,false);
});
test('809 floor-bound no accumulation and zero-price later change unknown; fee version reports net cash changes',()=>{
 const all={...input,reserveFloor:200,cash:200,assets:p(0,800,0),scenarios:{...input.scenarios,optimistic:[p(20),p(30),p(40)]}};
 const q=describeCashReserveFormation(compareAllocationStrategies(all,config)).paths.find(x=>x.scenario==='optimistic');assert.equal(q.observedRisingChecks,3);assert.equal(q.observedRisingReserveChecks,0);
 const zero={...input,scenarios:{...input.scenarios,base:[p(-100),p(-100),p(-100)]},plan:[0,0,0]};
 const z=describeCashReserveFormation(compareAllocationStrategies(zero,config)).paths.find(x=>x.scenario==='base');eq(z.rows[0].selectedAssetChangePct,-100);assert.equal(z.rows[1].selectedAssetChangePct,null);assert.equal(z.rows[1].risingReserveObserved,null);
 const net=compareAllocationFeePaths(input,config,{feePct:2,consent:true}),f=describeCashReserveFormation(net);assert.equal(f.transactionCostsIncluded,true);
 for(const p of f.paths)for(const x of p.rows)eq(x.cashChange,x.cashAfter-x.cashBefore);
});

test('810 goal and observed loss constraint matrix distinguishes goal-only, loss-only and both, exact limit',()=>{
 const g=describeAllocationGoalFit(compareAllocationStrategies(input,config)),h=g.rows.find(x=>x.strategy==='hold');
 assert.equal(g.months,3);assert.equal(g.goalPct,5);assert.equal(g.lossLimitPct,30);assert.deepEqual(g.rows.map(x=>x.strategy),STRATEGY_IDS);
 assert.deepEqual(h.paths.map(x=>x.status),['both','loss-only','neither']);assert.equal(h.bothCount,1);assert.equal(h.goalCount,1);assert.equal(h.lossWithinCount,2);
 eq(h.paths[1].goalShortfallPct,5);eq(h.paths[1].lossExcessPct,0);eq(h.paths[2].lossExcessPct,6);eq(h.worstGoalShortfallPct,41);eq(h.worstLossExcessPct,6);
 const d=g.rows.find(x=>x.strategy==='dip-staged');assert.equal(d.paths[1].status,'both');const tighter=describeAllocationGoalFit(compareAllocationStrategies({...input,lossLimitPct:29},config));assert.equal(tighter.rows.find(x=>x.strategy==='dip-staged').paths[1].status,'goal-only');assert.equal(g.probability,null);assert.equal(g.recommendation,null);assert.equal(g.observedDrawdownOnly,true);
});
test('810 evaluates fee-adjusted path independently, rejects absent or inconsistent input, does not rank',()=>{
 const gross=describeAllocationGoalFit(compareAllocationStrategies(input,config));
 const net=describeAllocationGoalFit(compareAllocationFeePaths(input,config,{feePct:2,consent:true}));
 assert.equal(gross.transactionCostsIncluded,false);assert.equal(net.transactionCostsIncluded,true);assert.equal(net.feePct,2);assert.equal(net.rows.find(x=>x.strategy==='dip-staged').paths[1].goalMet,false);
 const result=compareAllocationStrategies(input,config);
 assert.throws(()=>describeAllocationGoalFit({...result,results:result.results.slice(0,2)}));
 const bad=structuredClone(result);bad.results[0].strategies[0].goalMet=false;assert.throws(()=>describeAllocationGoalFit(bad));
 assert.throws(()=>describeAllocationGoalFit(compareAllocationFeeSensitivity(input,config,{feePct:1,consent:true})));
 for(const months of [3,6,12,24,36])assert.equal(describeAllocationGoalFit(compareAllocationStrategies({...input,months},config)).months,months);
});

import {compareAllocationThresholds} from '../src/analysis/phase2-allocation-strategies.mjs';
test('1123 explicit zero, missing fee and actual staged fee threshold crossings',()=>{
 assert.equal(compareAllocationThresholds(input,config).changes,null);
 assert.throws(()=>compareAllocationThresholds(input,config,{feePct:2}));
 assert.deepEqual(compareAllocationThresholds(input,config,{feePct:0,consent:true}).changes,[]);
 const opts={feePct:2,consent:true};
 const {gross,net,changes,fee}=compareAllocationThresholds(input,config,opts);
 assert.deepEqual(fee,compareAllocationFeeSensitivity(input,config,opts));
 assert.equal(changes.length,1);
 const c=changes[0];
 assert.deepEqual([c.strategy,c.scenario,c.from,c.to,c.goalChanged,c.lossChanged],['dip-staged','base','both','neither',true,true]);
 const g=get(gross,'base','dip-staged'),n=get(net,'base','dip-staged');
 eq(c.returnDelta,n.finalReturnPct-g.finalReturnPct);
 eq(c.depthDelta,Math.abs(n.maxDrawdownPct)-Math.abs(g.maxDrawdownPct));
 assert.ok(c.depthDelta>0&&c.returnDelta<0);
});
test('1123 single-constraint transitions preserve the other verdict',()=>{
 const {changes}=compareAllocationThresholds({...input,lossLimitPct:29},config,{feePct:2,consent:true});
 assert.deepEqual(changes.map(x=>[x.strategy,x.goalChanged,x.lossChanged]),[['dip-staged',true,false],['periodic',false,true]]);
});
test('exact twenty percent triggers both stages once even with fees or no surplus',()=>{
 for(const cash of [100,200]){
  const d=get(compareAllocationFeePaths({...input,cash},{...config,dipThresholds:[10,20]},{feePct:1,consent:true}),'base','dip-staged');
  assert.deepEqual(d.rows.map(x=>x.triggeredNow),[[],[10,20],[]]);
  eq(d.remainingCash,100);eq(d.rows[1].purchase+d.rows[1].fee,cash-100);
 }
});
