import test from 'node:test';import assert from 'node:assert/strict';
import {compareAllocationStrategies,compareAllocationFeeSensitivity,compareAllocationFeePaths,describeMixedAllocation,describeCashReserveFormation,describeAllocationGoalFit,STRATEGY_IDS} from '../src/analysis/phase2-allocation-strategies.mjs';
const p=(growth,defensive=0,leveraged=0)=>({growth,defensive,leveraged});
const input={ticker:'NDX',baseDate:'2024-01-01',months:3,assets:p(600,100,100),cash:200,reserveFloor:100,goalPct:5,lossLimitPct:30,buyAsset:'growth',plan:[0,0,0],scenarios:{optimistic:[p(20),p(30),p(40)],base:[p(-20),p(-50),p(0)],pessimistic:[p(-20),p(-50),p(-60)]}};
const config={fixedCashPct:20,riskCashPct:{low:10,neutral:20,high:50},riskStates:{optimistic:['unknown','unknown','unknown'],base:['low','unknown','high'],pessimistic:['high','high','high']},dipThresholds:[15,40],mixWeights:{growth:40,defensive:30,leveraged:10,cash:20},rebalanceEvery:1};
import {comparePlanAlternatives} from '../src/ui/phase2-quarter-alternatives.mjs';
const result=compareAllocationFeePaths(input,config,{feePct:0.1,consent:true});
const plan={start:input.baseDate,ticker:'NDX',months:3,alternatives:['mixed','hold'],goalPct:100,lossLimitPct:0};
test('plan goals are independent of simulator goals and filtering preserves the chosen alternatives',()=>{
 const rows=comparePlanAlternatives(plan,result,true);
 assert.deepEqual(rows.map(x=>x.strategy),['mixed','hold','mixed','hold','mixed','hold']);
 assert.ok(rows.every(x=>!x.goalMet));
 assert.ok(rows.some(x=>x.overLimit));
 const flat=rows[1];
 const exact=comparePlanAlternatives({...plan,goalPct:flat.returnPct,lossLimitPct:-flat.drawdown},result,true)[1];
 assert.equal(exact.goalMet,true);
 assert.equal(exact.overLimit,false);
});
test('reject mismatched baseline and revoked access',()=>{
 for(const diff of [{ticker:'SPX'},{start:'2024-04-01'},{months:1}])assert.throws(()=>comparePlanAlternatives({...plan,...diff},result,true));
 assert.throws(()=>comparePlanAlternatives(plan,null,true));
 assert.throws(()=>comparePlanAlternatives(plan,result,false));
});
