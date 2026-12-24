import test from 'node:test';import assert from 'node:assert/strict';
import {scenarioTargetDate,compareCashAllocation,compareCashStress,buildLongScenario,LONG_HORIZONS} from '../src/analysis/phase2-long-scenarios.mjs';
const assumptions=[{scenario:'optimistic',indexReturnPct:20,assetReturnPct:30},{scenario:'base',indexReturnPct:5,assetReturnPct:0},{scenario:'pessimistic',indexReturnPct:-20,assetReturnPct:-40}];
const opts={ticker:'NDX',baseDate:'2024-01-31',months:3,indexLevel:100,assumptions,portfolio:{total:1000,cash:100,targetCashPct:30}};
test('five approved horizons and clamped target dates',()=>{assert.deepEqual(LONG_HORIZONS,[3,6,12,24,36]);assert.equal(scenarioTargetDate('2024-01-31',3),'2024-04-30');assert.equal(scenarioTargetDate('2023-08-31',6),'2024-02-29');assert.throws(()=>scenarioTargetDate('2024-01-01',1));assert.throws(()=>scenarioTargetDate('2024-02-30',3));});
test('explicit assumptions create endpoints only and independent portfolio changes',()=>{const r=buildLongScenario(opts);assert.equal(r.rows[0].indexEndpoint,120);assert.equal(r.rows[0].portfolio.originalEnd,1270);assert.equal(r.rows[0].portfolio.newEnd,1210);assert.equal(r.rows[0].portfolio.profitDifference,-60);assert.equal(r.rows[2].portfolio.originalEnd,640);assert.equal(r.rows[2].portfolio.newEnd,720);assert.equal(r.rows[2].portfolio.profitDifference,80);assert.equal(r.forecastPath,null);assert.equal(r.modelEligible,false);assert.equal(r.probability,null);});
test('missing assumptions are null, not zero; no portfolio or leverage inferred from index',()=>{const a=assumptions.map(x=>({...x,assetReturnPct:null,indexReturnPct:null}));const r=buildLongScenario({...opts,assumptions:a});assert.ok(r.rows.every(x=>x.indexEndpoint===null&&x.portfolio===null));const b=buildLongScenario({...opts,portfolio:null});assert.ok(b.rows.every(x=>x.portfolio===null));});
test('cash adjustment can protect or incur opportunity cost; zero/full cash boundary',()=>{const a=compareCashAllocation({total:1000,cash:100,targetCashPct:100,assetReturnPct:-100});assert.equal(a.originalEnd,100);assert.equal(a.newEnd,1000);assert.equal(a.cashChange,900);const b=compareCashAllocation({total:1000,cash:500,targetCashPct:0,assetReturnPct:10});assert.equal(b.profitDifference,50);assert.equal(b.newEnd,1100);});
test('reject contradictory assumptions, invalid portfolio, unsupported ticker, invalid values',()=>{assert.throws(()=>buildLongScenario({...opts,ticker:'TQQQ'}));assert.throws(()=>buildLongScenario({...opts,assumptions:[{...assumptions[0],indexReturnPct:-50},...assumptions.slice(1)]}));assert.throws(()=>buildLongScenario({...opts,portfolio:{total:100,cash:101,targetCashPct:20}}));assert.throws(()=>compareCashAllocation({total:100,cash:10,targetCashPct:50,assetReturnPct:-101}));assert.throws(()=>buildLongScenario({...opts,indexLevel:Infinity}));});

test('394-395 paired cash stress preserves assumptions and shows both opportunity cost and protection',()=>{
 const o={total:1000,cash:100,targetCashPct:30,magnitudePct:20},r=compareCashStress(o);
 assert.equal(r.up.originalEnd,1180);assert.equal(r.up.newEnd,1140);assert.equal(r.up.profitDifference,-40);
 assert.equal(r.down.originalEnd,820);assert.equal(r.down.newEnd,860);assert.equal(r.down.profitDifference,40);
 assert.equal(r.up.cashChange,200);assert.equal(r.down.cashChange,200);
 assert.equal(r.modelEligible,false);assert.equal(r.actualOrders,false);assert.equal(r.probability,null);
 assert.equal(compareCashStress({...o,magnitudePct:0}).down.profitDifference,0);
 assert.equal(compareCashStress({...o,targetCashPct:100,magnitudePct:100}).down.newEnd,1000);
 assert.throws(()=>compareCashStress({...o,magnitudePct:101}));assert.throws(()=>compareCashStress({...o,cash:1001}));
});

test('800 original and changed cash percentages, exact asymmetric cash proportions and return rates',()=>{const r=compareCashStress({total:100000000,cash:10000000,targetCashPct:25,magnitudePct:25});assert.equal(r.up.originalCashPct,10);assert.equal(r.up.targetCashPct,25);assert.equal(r.down.cashChange,15000000);assert.equal(r.down.originalProfit,-22500000);assert.equal(r.down.newProfit,-18750000);assert.equal(r.down.originalReturnPct,-22.5);assert.equal(r.down.newReturnPct,-18.75);assert.equal(r.down.profitDifference,3750000);assert.equal(r.up.profitDifference,-3750000);const no=compareCashStress({total:300,cash:100,targetCashPct:100/3,magnitudePct:50});assert.ok(Math.abs(no.down.profitDifference)<1e-10);const all=compareCashStress({total:100,cash:100,targetCashPct:0,magnitudePct:100});assert.equal(all.down.newEnd,0);assert.equal(all.up.newEnd,200);assert.equal(all.down.originalEnd,100);});
import './phase2-horizon-research.test.mjs';

test('shared index-only contract keeps every horizon, ordered exact endpoints, zero and null',async()=>{
 const {scenarioIndexSnapshot}=await import('../src/analysis/phase2-scenario-index-contract.mjs');
 const assumptions=[{scenario:'pessimistic',indexReturnPct:-100},{scenario:'optimistic',indexReturnPct:10000},{scenario:'base',indexReturnPct:0}];
 for(const ticker of ['NDX','SPX'])for(const [months,targetDate] of [[3,'2024-02-29'],[6,'2024-05-30'],[12,'2024-11-30'],[24,'2025-11-30'],[36,'2026-11-30']]){
  const input={ticker,baseDate:'2023-11-30',months,indexLevel:1234.567,assumptions},r=scenarioIndexSnapshot(input);
  assert.equal(r.targetDate,targetDate);assert.deepEqual(r.rows.map(x=>x.indexEndpoint),[1234.567*(1+10000/100),1234.567,0]);
  assert.deepEqual(scenarioIndexSnapshot({...input,indexLevel:null}).rows.map(x=>x.indexEndpoint),[null,null,null]);
  assert.deepEqual(scenarioIndexSnapshot({...input,assumptions:assumptions.map(x=>x.scenario==='base'?{...x,indexReturnPct:null}:x)}).rows.map(x=>x.indexReturnPct),[10000,null,-100]);
 }
 const input={ticker:'NDX',baseDate:'2024-01-31',months:3,indexLevel:1,assumptions};
 for(const change of [{indexLevel:0},{months:9},{ticker:'X'},{assumptions:[...assumptions.slice(0,2),{scenario:'base',indexReturnPct:10001}]},{assumptions:[...assumptions.slice(0,2),{scenario:'base',indexReturnPct:-101}]}])assert.throws(()=>scenarioIndexSnapshot({...input,...change}));
});
