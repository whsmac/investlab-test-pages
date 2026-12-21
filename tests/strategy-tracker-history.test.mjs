import test from 'node:test';
import assert from 'node:assert/strict';
import {createStrategy,withTradeAllocation,replayDocument} from '../src/strategy/strategy-tracker-document.mjs';
import {evaluateStrategy,validateAllocation} from '../src/strategy/investment-strategy-tracker.mjs';
import {closeStrategy,plannedTargetQuantity} from '../src/strategy/strategy-tracker-closure.mjs';
import {strategyHistory} from '../src/strategy/strategy-tracker-history.mjs';
import {tradeSettlement} from '../src/ledger/pilot-brokerage-settlement.mjs';
const opening={accounts:[{id:'a'}],entries:[{id:'old',accountId:'a',date:'2026-11-26',type:'OPEN',currency:'USD',symbol:'TSLA',qty:100,price:370}]};
const plan={group:'test',name:'test',targetCash:0,trades:[{side:'sell',ticker:'TSLA',quantity:100,price:370,fee:0},{side:'buy',ticker:'TQQQ',quantity:500,price:50,fee:0},{side:'sell',ticker:'TQQQ',quantity:500,price:65,fee:0},{side:'buy',ticker:'TSLA',quantity:100,price:400,fee:0}]};
const s=createStrategy({id:'s',name:'test',accountId:'a',target:{kind:'stock',symbol:'TSLA',mode:'growth',value:20},baseline:{quantity:100,valueUsd:37000},assets:[{accountId:'a',kind:'stock',symbol:'TSLA',quantity:100}],ledger:opening,startedAt:'2026-11-27T00:00:00Z',plan});
const ledger={...opening,entries:[...opening.entries,{id:'sell',accountId:'a',date:'2026-11-28',created:1,type:'SELL',currency:'USD',symbol:'TSLA',qty:100,price:370},{id:'buy',accountId:'a',date:'2026-11-28',created:2,type:'BUY',currency:'USD',symbol:'TQQQ',qty:500,price:50}]};
const assigned=withTradeAllocation(withTradeAllocation(s,ledger,'sell',100,tradeSettlement),ledger,'buy',500,tradeSettlement);
const accounts=new Map([['a',{cash:{USD:12000,KRW:0},holdings:[{symbol:'TQQQ',qty:500}]}]]);
const market=new Map([['TSLA',[{date:'2026-11-27',close:370},{date:'2026-11-28',close:400}]],['TQQQ',[{date:'2026-11-28',close:60}]]]);
const q=new Map([['TSLA',{price:400}],['TQQQ',{price:60}]]);
const project=(ss,a=accounts,l=ledger)=>replayDocument({version:1,strategies:ss},l,tradeSettlement,validateAllocation,a);
const p=project([assigned])[0],history=strategyHistory(assigned,ledger,market,{end:'2026-11-28'});
const c=closeStrategy(p,evaluateStrategy(p,q),{endedAt:'2026-11-29T00:00:00Z',history});
test('historical trade date changes holdings and acquisition count',()=>{assert.equal(history[0].quantity,100);assert.equal(history[1].quantity,105);assert.equal(history[1].valueUsd,42000)});
test('missing quote leaves gap, never zero',()=>{const rows=strategyHistory(assigned,ledger,new Map([['TSLA',market.get('TSLA')]]),{end:'2026-11-28'});assert.equal(rows[1].quantity,null)});
test('closed actual and estimated quantities remain distinct',()=>{assert.equal(c.closure.actualQuantity,0);assert.equal(c.closure.estimateQuantity,105);assert.equal(c.closure.plannedQuantity,100)});
test('closed history independent of later data',()=>assert.deepEqual(strategyHistory(c,{entries:[]},new Map()),history));
test('closing releases holdings, not historical transaction allocations',()=>{const newer=createStrategy({id:'new',name:'new',accountId:'a',target:s.target,baseline:s.baseline,assets:p.assets,ledger,startedAt:'2026-11-29T00:00:00Z'});assert.equal(project([c,newer]).length,2);assert.throws(()=>project([c,{...assigned,id:'duplicate'}]))});
test('closed strategy cannot allocate more trades',()=>assert.throws(()=>withTradeAllocation(c,ledger,'sell',1,tradeSettlement)));
test('plan cannot use unavailable starting cash',()=>assert.equal(plannedTargetQuantity({...s,plan:{...plan,trades:[{side:'buy',ticker:'TSLA',quantity:1,price:370,fee:0}]}}),null));
test('no pre-start or future date results',()=>assert.deepEqual(strategyHistory(s,opening,market,{end:'2026-11-26'}),[]));

import {strategyHistoryReview} from '../src/strategy/strategy-tracker-history.mjs';
import {assertActualStrategyQuoteDates} from '../src/strategy/strategy-tracker-actual-start.mjs';
test('a closed snapshot respects date and window, including pre-start and invalid input',()=>{
 const read=options=>strategyHistory(c,{entries:[]},new Map(),options);
 assert.deepEqual(read({end:'2026-11-27'}),history.slice(0,1));
 assert.deepEqual(read({end:'2026-11-26'}),[]);
 assert.deepEqual(read({end:'2026-11-28',maxDays:1}),history.slice(-1));
 assert.throws(()=>read({end:'2026-02-30'}));
 assert.throws(()=>read({maxDays:0}));
 const clone=read({});clone[0].quantity=0;assert.equal(c.closure.history[0].quantity,100);
});
test('no pre-purchase mark, no carry across a split with a missing factor between',()=>{
 const prices=new Map(market);
 prices.set('TQQQ',[{date:'2026-11-27',close:25},{date:'2026-11-29',close:50}]);
 const report=strategyHistoryReview(assigned,ledger,prices,{end:'2026-11-29'});
 assert.equal(report.rows[1].valueUsd,null);
 assert.equal(report.gaps.get('TQQQ 거래 이후 종가 미확보'),1);
 assert.equal(report.rows[2].valueUsd,37000);
 prices.set('TSLA',[{date:'2026-11-27',close:100,split_factor:2},{date:'2026-11-28',close:100},{date:'2026-11-29',close:100,split_factor:1}]);
 assert.equal(strategyHistoryReview(assigned,ledger,prices,{end:'2026-11-29'}).gaps.get('TSLA 분할 검산 필요'),1);
});
test('a later brokerage entry cannot impose a raw-price rule on an earlier day',()=>{
 const later={...ledger,entries:ledger.entries.map(e=>e.id==='sell'?{...e,brokerage:{}}:e)};
 assert.deepEqual(strategyHistory(s,later,market,{end:'2026-11-27'}),history.slice(0,1));
});
test('actual evaluation checks post-buy, future, stale and invalid dates',()=>{
 const actual={...p,actualOrigin:{date:'2026-11-27'}};
 const check=(date,asOf='2026-12-05')=>assertActualStrategyQuoteDates(actual,new Map([['TSLA',{date:asOf}],['TQQQ',{date}]]),{asOf,ledger});
 assert.equal(check('2026-11-28'),true);
 assert.throws(()=>check('2026-11-27','2026-11-29'));
 assert.throws(()=>check('2026-11-28','2026-12-06'));
 assert.throws(()=>check('2026-12-06'));
 assert.throws(()=>check('2026-11-31'));
});
test('historical funding is applied only from the allocated date and does not create a profit',()=>{
 const l={...ledger,entries:[...ledger.entries,{id:'deposit',accountId:'a',date:'2026-11-29',type:'DEPOSIT',currency:'USD',amount:400}]};
 const funded=withTradeAllocation(assigned,l,'deposit',400,tradeSettlement);
 const report=strategyHistoryReview(funded,l,market,{end:'2026-11-30'});
 assert.deepEqual(report.rows.slice(0,2),history);
 assert.equal(report.rows[2].valueUsd,history[1].valueUsd+400);
 assert.equal(report.rows[2].returnPct,history[1].returnPct);
 assert.equal(report.rows[3].returnPct,history[1].returnPct);
 assert.equal(report.gaps.size,0);
});
test('an unassigned sale breaks the account bound until repurchase, even when the final balance matches',()=>{
 const l={...ledger,entries:[...ledger.entries,
  {id:'outside1',date:'2026-11-29',accountId:'a',type:'SELL',currency:'USD',symbol:'TQQQ',qty:1,price:60},
  {id:'outside2',date:'2026-12-01',accountId:'a',type:'BUY',currency:'USD',symbol:'TQQQ',qty:1,price:60}]};
 const {rows,accountGapDays}=strategyHistoryReview(assigned,l,market,{end:'2026-12-01',checkAccount:true});
 assert.equal(accountGapDays,2);
 assert.deepEqual(rows.map(r=>r.valueUsd),[37000,42000,null,null,42000]);
});
