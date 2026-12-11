import test from 'node:test';
import assert from 'node:assert/strict';
import {createStrategy,eligibleTrades,withTradeAllocation,replayDocument,validateDocument} from '../src/strategy/strategy-tracker-document.mjs';
import {validateAllocation} from '../src/strategy/investment-strategy-tracker.mjs';
import {tradeSettlement} from '../src/ledger/pilot-brokerage-settlement.mjs';
const ledger={accounts:[{id:'a'}],entries:[{id:'old',accountId:'a',date:'2026-11-26',type:'BUY',currency:'USD',symbol:'TSLA',qty:10,price:300}]};
const st=createStrategy({id:'s',name:'test',accountId:'a',target:{kind:'stock',symbol:'TSLA',mode:'growth',value:20},baseline:{quantity:10,valueUsd:3000},assets:[{accountId:'a',kind:'stock',symbol:'TSLA',quantity:10}],ledger,startedAt:'2026-11-27T00:00:00Z'});
const later={...ledger,entries:[...ledger.entries,{id:'sell',accountId:'a',date:'2026-11-27',created:1,type:'SELL',currency:'USD',symbol:'TSLA',qty:10,price:421,feeUsd:10},{id:'buy',accountId:'a',date:'2026-11-27',created:2,type:'BUY',currency:'USD',symbol:'TQQQ',qty:80,price:49.875,feeUsd:10}]};
const accounts=new Map([['a',{cash:{USD:200,KRW:0},holdings:[{symbol:'TQQQ',qty:80}]}]]);
const assign=(s,id,q)=>withTradeAllocation(s,later,id,q,tradeSettlement);
const pair=assign(assign(st,'sell',10),'buy',80);
const doc=s=>({version:1,strategies:s});
const replay=(s,l=later,a=accounts)=>replayDocument(doc(s),l,tradeSettlement,validateAllocation,a);
test('paired actual trades use net settlement and fees',()=>{const r=replay([pair])[0];assert.equal(r.assets.find(a=>a.symbol==='TQQQ').quantity,80);assert.equal(r.assets.find(a=>a.kind==='cash').quantity,200);assert.equal(r.baseline.quantity,10)});
test('existing trades not eligible',()=>{assert.equal(eligibleTrades(st,later).length,2);assert.throws(()=>assign(st,'old',1))});
test('edited or removed allocated trade fails closed',()=>{assert.throws(()=>replay([pair],{...later,entries:later.entries.map(e=>e.id==='buy'?{...e,feeUsd:11}:e)}));assert.throws(()=>replay([pair],{...later,entries:later.entries.filter(e=>e.id!=='sell')}))});
test('unfunded purchase blocked',()=>assert.throws(()=>replay([assign(st,'buy',80)])));
test('duplicate trade allocation blocked',()=>assert.throws(()=>replay([pair,{...pair,id:'s2'}])));
test('partial allocation prorates net proceeds',()=>{const a=new Map([['a',{cash:{USD:4200,KRW:0},holdings:[{symbol:'TSLA',qty:5}]}]]);assert.equal(replay([assign(st,'sell',5)],later,a)[0].assets.find(a=>a.kind==='cash').quantity,2100)});
test('a single completed leg cannot exceed real balance; full pair succeeds',()=>{assert.throws(()=>replay([assign(st,'sell',10)]));assert.doesNotThrow(()=>replay([pair]))});
test('duplicate document strategy id rejected',()=>assert.throws(()=>validateDocument(doc([st,st]))));
test('invalid original holdings blocked',()=>assert.throws(()=>replay([st])));

test('manual input order does not determine strategy cash or share balance within a trade date',()=>{
 const reversed={...later,entries:later.entries.map(e=>e.id==='buy'?{...e,created:0}:e)};
 const s=withTradeAllocation(withTradeAllocation(st,reversed,'buy',80,tradeSettlement),reversed,'sell',10,tradeSettlement);
 const p=replay([s],reversed)[0];assert.equal(p.assets.find(a=>a.kind==='cash').quantity,200);assert.equal(p.assets.find(a=>a.symbol==='TQQQ').quantity,80);
});
test('same-date funding, sell and multiple buys reconcile regardless of manual record order',()=>{
 const base={accounts:[{id:'a'}],entries:[]};
 const start=createStrategy({id:'s',name:'synthetic',accountId:'a',target:{kind:'stock',symbol:'AAA',mode:'direct',value:20},baseline:{quantity:10,valueUsd:1000},assets:[{accountId:'a',kind:'stock',symbol:'BBB',quantity:10}],ledger:base,startedAt:'2026-01-01T00:00:00Z'});
 const row=(id,date,type,other)=>({id,accountId:'a',date,type,currency:'USD',...other});
 const rows=[row('buy1','2026-01-02','BUY',{symbol:'USD',qty:3,price:50}),row('deposit','2026-01-02','DEPOSIT',{amount:100}),row('sell','2026-01-02','SELL',{symbol:'BBB',qty:10,price:100}),row('buy2','2026-01-03','BUY',{symbol:'CCC',qty:10,price:80})];
 const available=new Map([['a',{cash:{USD:160,KRW:0},holdings:[{symbol:'USD',qty:3},{symbol:'CCC',qty:10}]}]]);
 for(const order of [rows,[...rows].reverse(),[rows[1],rows[2],rows[0],rows[3]]]){
  const l={...base,entries:order.map((e,i)=>({...e,created:i+1}))};
  const s=l.entries.reduce((p,e)=>withTradeAllocation(p,l,e.id,e.qty??e.amount,tradeSettlement),start);
  const result=replay([s],l,available)[0];assert.equal(result.assets.find(a=>a.kind==='cash').quantity,150);assert.equal(result.netFundingUsd,100);assert.equal(result.assets.find(a=>a.kind==='stock'&&a.symbol==='USD').quantity,3);
 }
});
test('a later trade date cannot fund an earlier day deficit',()=>{
 const l={...later,entries:later.entries.map(e=>e.id==='sell'?{...e,date:'2026-11-28'}:e)};
 const s=withTradeAllocation(withTradeAllocation(st,l,'buy',80,tradeSettlement),l,'sell',10,tradeSettlement);
 assert.throws(()=>replay([s],l),/2026-11-27 USD 현금.*일말 부족/);
});
test('same-day share netting still rejects a negative end-of-day position',()=>{
 const l={...later,entries:[...later.entries,{id:'over',accountId:'a',date:'2026-11-27',type:'SELL',currency:'USD',symbol:'TQQQ',qty:81,price:50}]};
 const s=['sell','buy','over'].reduce((p,id)=>withTradeAllocation(p,l,id,l.entries.find(e=>e.id===id).qty,tradeSettlement),st);
 assert.throws(()=>replay([s],l),/2026-11-27 TQQQ.*일말 부족/);
});
