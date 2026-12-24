import test from 'node:test';
import assert from 'node:assert/strict';
import {holdingsScenarioBase,compareHoldingsScenarios} from '../src/analysis/phase2-holdings-scenarios.mjs';
const allocation={complete:true,mode:'KRW',selected:'private',total:1000,rows:[
 {kind:'security',ticker:'ASSET-A',quantity:2.5,amount:600},
 {kind:'security',ticker:'ASSET-B',quantity:7,amount:100},
 {kind:'cash',amount:300}
]};
const assumptions=[{ticker:'ASSET-B',optimistic:-10,base:0,pessimistic:-100},{ticker:'ASSET-A',optimistic:20,base:0,pessimistic:-40}];
const opts={allocation,baseDate:'2024-01-31',months:3,assumptions};
test('22-21 different per-holding scenario returns at fixed holdings and cash, no source mutation',()=>{
 const before=structuredClone(opts),r=compareHoldingsScenarios(opts);
 assert.equal(r.targetDate,'2024-04-30');
 assert.deepEqual(r.scenarios.map(s=>[s.endValue,s.pnl,s.cash]),[[1110,110,300],[1000,0,300],[660,-340,300]]);
 assert.equal(r.scenarios[0].rows[1].endValue,90);
 assert.equal(r.scenarios[2].rows[1].endValue,0);
 assert.equal(r.scenarios[0].rows[0].quantity,2.5);
 assert.equal(r.actualOrders||r.modelEligible||r.forecastVerified,false);
 assert.deepEqual(opts,before);
});
test('22-21 all-cash and no-cash portfolios produce distinct, bounded results',()=>{
 const cash=compareHoldingsScenarios({...opts,allocation:{...allocation,total:200,rows:[{kind:'cash',amount:200}]},assumptions:[]});
 assert.deepEqual(cash.scenarios.map(s=>s.endValue),[200,200,200]);
 const noCash=compareHoldingsScenarios({...opts,allocation:{...allocation,total:700,rows:allocation.rows.slice(0,2)}});
 assert.deepEqual(noCash.scenarios.map(s=>s.endValue),[810,700,360]);
});
test('22-21 refuses incomplete amount, wrong currency, missing or double-counted holdings and cash',()=>{
 for(const variant of [
  {...allocation,complete:false},{...allocation,mode:'USD'},{...allocation,total:1001},
  {...allocation,rows:[...allocation.rows,{kind:'cash',amount:0}]},
  {...allocation,rows:[...allocation.rows,{...allocation.rows[0],amount:0}]},
  {...allocation,rows:allocation.rows.map((r,i)=>i===0?{...r,quantity:0}:r)},
  {...allocation,rows:allocation.rows.map((r,i)=>i===0?{...r,amount:NaN}:r)}
 ])assert.throws(()=>holdingsScenarioBase(variant));
});
test('22-21 rejects omissions, stale/unknown symbol, duplicate, invalid returns and invalid target dates',()=>{
 for(const a of [assumptions.slice(0,1),[assumptions[0],assumptions[0]],
  [{...assumptions[0],ticker:'not-held'},assumptions[1]],
  [{...assumptions[0],base:null},assumptions[1]],[{...assumptions[0],pessimistic:-101},assumptions[1]],
  [{...assumptions[0],base:Infinity},assumptions[1]],[{...assumptions[0],optimistic:10001},assumptions[1]]])
  assert.throws(()=>compareHoldingsScenarios({...opts,assumptions:a}));
 assert.throws(()=>compareHoldingsScenarios({...opts,baseDate:'2024-02-31'}));
 assert.throws(()=>compareHoldingsScenarios({...opts,months:2}));
});
