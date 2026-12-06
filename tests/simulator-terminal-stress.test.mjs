import test from 'node:test';import assert from 'node:assert/strict';
import {compareScenarios} from '../src/simulator/scenario-comparison.mjs';
import {compareTerminalStress} from '../src/analysis/simulator-terminal-stress.mjs';
const portfolio={cash:100,positions:{AAA:{quantity:10,averageCost:100}}};
test('each strategy compares hold using same terminal assumptions, cash is fixed',()=>{
 const r=compareScenarios(portfolio,[{name:'A',trades:[],terminalPrices:{AAA:200}},{name:'B',trades:[],terminalPrices:{AAA:50}}],{AAA:100});
 const original=structuredClone(r),x=compareTerminalStress(r,{shock:-20,limit:15});
 assert.equal(x[0].hold.initial,2100);assert.equal(x[0].strategy.after,1700);assert.equal(x[0].strategy.budget.status,'EXCEEDED');
 assert.equal(x[1].hold.initial,600);assert.equal(x[1].strategy.after,500);assert.equal(x[1].strategy.cash,100);
 assert.deepEqual(r,original);
});
test('more cash absorbs direct price shocks, invalid/zero valuation fails closed',()=>{
 const r={baseline:{final:{cash:0}},scenarios:[{name:'A',terminalValue:1000,baselineTerminalValue:1000,final:{cash:600}},{name:'B',terminalValue:0,baselineTerminalValue:1000,final:{cash:0}}]};
 const x=compareTerminalStress(r,{shock:-30,limit:15});assert.equal(x[0].hold.after,700);assert.equal(x[0].strategy.after,880);assert.equal(x[0].strategy.budget.status,'WITHIN');assert.equal(x[1].strategy.status,'UNAVAILABLE');
 assert.throws(()=>compareTerminalStress({...r,scenarios:[{...r.scenarios[0],terminalValue:10}]}));
});
