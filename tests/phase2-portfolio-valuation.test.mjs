import test from 'node:test'
import assert from 'node:assert/strict'
import {holdingReturnPct,historicalInputs} from '../src/analysis/phase2-portfolio-valuation.mjs'
const base={data:{entries:[{date:'2024-02-29'},{date:'2024-03-01'},{date:'2024-03-02'}]},asOf:'2024-03-01',fx:1300,fxDate:'2024-02-29'}
const quote={kind:'historical_close',date:'2024-02-23',currency:'USD',close:10}
test('real zero return, missing cost, incomplete market data and negative result',()=>{
 assert.equal(holdingReturnPct(true,0,100),0)
 assert.equal(holdingReturnPct(true,-2,10),-20)
 for(const c of [0,-1,null,NaN,Infinity])assert.equal(holdingReturnPct(true,1,c),null)
 assert.equal(holdingReturnPct(false,100,200),null)
})
test('exact seven-day boundary, no later trades or changes to live inputs',()=>{
 const input={...base,prices:new Map([['A',quote]])},copy=structuredClone(input)
 const r=historicalInputs(input)
 assert.equal(r.prices.size,1);assert.equal(r.data.entries.length,2);assert.equal(r.fx,1300)
 assert.deepEqual(input,copy)
})
test('no current, future, expired, mismatched or invalid price in as-of view',()=>{
 for(const patch of [{date:'2024-02-22'},{date:'2024-03-02'},{date:'2024-02-30'},{kind:'current_quote'},{ticker:'B'},{close:0},{currency:'KRW'}]){
  const r=historicalInputs({...base,prices:new Map([['A',{...quote,...patch}]])})
  assert.equal(r.prices.size,0)
 }
})
test('foreign exchange date is checked separately from stock dates',()=>{
 for(const fxDate of ['2024-02-22','2024-03-02','2024-02-30','']){
  const r=historicalInputs({...base,fxDate,prices:new Map([['A',quote]])})
  assert.equal(r.fx,null);assert.equal(r.fxDate,'');assert.equal(r.prices.size,1)
 }
 assert.throws(()=>historicalInputs({...base,asOf:'2024-02-30',prices:new Map()}))
})
