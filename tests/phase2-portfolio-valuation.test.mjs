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

import {makePositionTransfer,readPositionTransfer} from '../src/analysis/phase2-position-transfer.mjs';
import {buildPortfolioAllocation} from '../src/ui/pilot-portfolio-allocation.mjs';
const transferDay='2024-01-31';
test('22-12 historical ledger valuation exports only aggregate won with conserved rounding',()=>{
 const data={version:1,accounts:[{id:'private',name:'sensitive',type:'brokerage'}],
  entries:[{id:'1',date:transferDay,accountId:'private',type:'OPEN',symbol:'TSLA',qty:2,price:50},
   {id:'2',date:transferDay,accountId:'private',type:'DEPOSIT',currency:'USD',amount:1},
   {id:'3',date:'2024-02-01',accountId:'private',type:'DEPOSIT',currency:'KRW',amount:50000}]};
 const copy=structuredClone(data);
 const input=historicalInputs({asOf:transferDay,data,prices:new Map([['TSLA',{...quote,date:transferDay,close:100}]]),fx:1300.6,fxDate:transferDay});
 const a=buildPortfolioAllocation({...input,selected:'private'});
 const packet=makePositionTransfer(a,transferDay,new Map([['TSLA','growth']]));
 assert.equal(packet.total,261421);
 assert.deepEqual(packet.totals,{growth:260120,defensive:0,leveraged:0,cash:1301});
 assert.doesNotMatch(packet.text,/private|sensitive|TSLA|qty|OPEN/);
 assert.deepEqual(readPositionTransfer('\uFEFF'+packet.text,transferDay).totals,packet.totals);
 assert.deepEqual(data,copy);
 const missing=buildPortfolioAllocation({...input,prices:new Map()});
 assert.throws(()=>makePositionTransfer(missing,transferDay,new Map()));
});
test('22-12 transfer requires complete KRW prices, classified holdings, matching day and gross value',()=>{
 const a={mode:'KRW',complete:true,total:11.2,rows:[
  {kind:'security',ticker:'A',amount:5.6},{kind:'security',ticker:'B',amount:5.6}]};
 const mapping=new Map([['A','defensive'],['B','leveraged']]);
 const {text,totals}=makePositionTransfer(a,transferDay,mapping);
 assert.deepEqual(totals,{growth:0,defensive:6,leveraged:5,cash:0});
 for(const patch of [{complete:false},{mode:'USD'},{total:12},{rows:[a.rows[0],a.rows[0]]}])
  assert.throws(()=>makePositionTransfer({...a,...patch},transferDay,mapping));
 for(const invalid of [new Map(),new Map([['A','cash'],['B','growth']])])
  assert.throws(()=>makePositionTransfer(a,transferDay,invalid));
 for(const invalid of [text.replace(',11\r',',99\r'),text+'\n',text.replace(',6,',',=6,'),text.replace('성장원','종목명')])
  assert.throws(()=>readPositionTransfer(invalid,transferDay));
 assert.throws(()=>readPositionTransfer(text,'2024-02-01'));
});
