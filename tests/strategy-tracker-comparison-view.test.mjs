import test from 'node:test';
import assert from 'node:assert/strict';
import {strategyExecutionRows,executionBases,comparisonSymbolRows,comparisonChartRows,originalPricePoint} from '../src/strategy/strategy-tracker-comparison-view.mjs';
import {startActualStrategy} from '../src/strategy/strategy-tracker-start.mjs';
import {replayDocument} from '../src/strategy/strategy-tracker-document.mjs';
import {evaluateStrategy,validateAllocation} from '../src/strategy/investment-strategy-tracker.mjs';
import {tradeSettlement} from '../src/ledger/pilot-brokerage-settlement.mjs';
import {liquidationComparison} from '../src/strategy/strategy-tracker-actual-start.mjs';
import {strategyHistory} from '../src/strategy/strategy-tracker-history.mjs';
const date='2026-11-27',accountId='a';
const e=(id,type,symbol,qty,price,feeUsd)=>({id,accountId,date,type,symbol,qty,price,feeUsd,currency:'USD',created:1795761207000});
const chosen=[e('s','SELL','TSLA',95,386.87,92.64),e('t','BUY','TQQQ',391,47.48,46.41),e('q','BUY','QLD',132,70.43,23.24),e('u','BUY','USD',223,41.66,23.22)];
const ledger={accounts:[{id:accountId}],entries:[...chosen,e('other','BUY','BITU',367,8,0)]},accounts=new Map([['a',{holdings:[{symbol:'TQQQ',qty:589},{symbol:'QLD',qty:132},{symbol:'USD',qty:299},{symbol:'BITU',qty:367}],cash:{USD:18.19,KRW:0}}]]);
const doc=startActualStrategy({doc:{version:1,strategies:[]},ledger,accounts,accountId,date,entryIds:chosen.map(x=>x.id),name:'actual',mode:'growth',value:20,id:'one'});
const s=doc.strategies[0],p=replayDocument(doc,ledger,tradeSettlement,validateAllocation,accounts)[0],q=new Map([['TSLA',400],['TQQQ',48.85],['QLD',71.75],['USD',41.88]].map(([t,price])=>[t,{price,date}]));
const trades=strategyExecutionRows(s,ledger),bases=executionBases(trades),r=evaluateStrategy(p,q),c=liquidationComparison(p,r,400);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
test('only selected executed trades, not whole account; no invented execution time',()=>{assert.equal(trades.length,4);assert.ok(trades.every(t=>t.executedAt===null));assert.ok(!trades.some(t=>t.symbol==='BITU'));assert.equal(trades.find(t=>t.symbol==='TSLA').quantity,95)});
test('price and amount rows are strategy quantities with Hold separate',()=>{const rows=comparisonSymbolRows(p,bases,q);assert.equal(rows.length,4);assert.equal(rows.find(a=>a.symbol==='TQQQ').quantity,391);assert.equal(rows.find(a=>a.symbol==='USD').quantity,223);near(rows.find(a=>a.symbol==='TSLA').holdValue,38000);assert.equal(rows.find(a=>a.symbol==='TSLA').quantity,0);near(rows.filter(a=>!a.reference).reduce((n,a)=>n+a.value,0),37910.59)});
test('no pre-start prices and no bogus percentage',()=>{const old=new Map(q);old.set('TQQQ',{date:'2026-11-25',price:45.28});const t=comparisonSymbolRows(p,bases,old).find(a=>a.symbol==='TQQQ');assert.equal(t.price,null);assert.equal(t.changePct,null);assert.equal(t.value,null)});
test('chart starts at actual gross execution values, raw and fair comparison both available',()=>{const pts=comparisonChartRows([],r,c,s.actualOrigin,{bases});assert.equal(pts.length,2);near(pts[0].holdUsd,36752.65);near(pts[0].valueUsd,37151.62);near(pts[1].rawDifferenceUsd,-89.41);near(pts[1].relativeUsd,-673.89)});
test('actual daily close returns and current return use original execution price',()=>{const market=new Map([...q].map(([t,v])=>[t,[{date,close:v.price,as_traded_close:v.price}]]));const h=strategyHistory(s,ledger,market,{end:date});assert.equal(h.length,1);near(h[0].symbolReturns.TSLA,(400/386.87-1)*100);near(h[0].symbolReturns.TQQQ,(48.85/47.48-1)*100);near(originalPricePoint(bases,new Map([['TSLA',400]]),'current').TSLA,(400/386.87-1)*100);assert.equal(originalPricePoint(bases,new Map(),'current').USD,null)});
test('missing comparison does not fabricate current point',()=>{assert.equal(comparisonChartRows([],r,null,s.actualOrigin,{bases}).length,1)});

test('followup display includes allocated cash and proportional stock trades, not unrelated trades or initial benchmark',async()=>{
 const {strategyFollowupRows}=await import('../src/strategy/strategy-tracker-comparison-view.mjs');
 const {withTradeAllocation}=await import('../src/strategy/strategy-tracker-document.mjs');
 const d='2026-12-02';
 const deposit={id:'cash-fixture',accountId,date:d,type:'DEPOSIT',currency:'USD',amount:1200,created:1};
 const sell={id:'sell-fixture',accountId,date:d,type:'SELL',symbol:'QLD',qty:20,price:51,feeUsd:2,currency:'USD',created:2};
 const buy={id:'buy-fixture',accountId,date:d,type:'BUY',symbol:'TQQQ',qty:10,price:40,feeUsd:2,currency:'USD',created:3};
 const fx={id:'fx-fixture',accountId,date:d,type:'FX',currency:'USD',amount:100,toCurrency:'KRW',toAmount:130000,created:4};
 const other={...deposit,id:'unassigned-fixture'};
 const db={...ledger,entries:[...ledger.entries,deposit,sell,buy,fx,other]};
 let a=withTradeAllocation(s,db,deposit.id,1200,tradeSettlement);
 const saved=a.allocations;
 a=withTradeAllocation(a,db,sell.id,20,tradeSettlement);
 a=withTradeAllocation(a,db,buy.id,5,tradeSettlement);
 a=withTradeAllocation(a,db,fx.id,50,tradeSettlement);
 const view=strategyFollowupRows(a,db,saved);
 assert.deepEqual(view.rows.map(r=>r.id),[deposit.id,sell.id,buy.id,fx.id]);
 assert.deepEqual(view.rows.map(r=>r.pending),[false,true,true,true]);
 assert.equal(view.rows[0].price,null);near(view.rows[1].settlement,1018);near(view.rows[2].settlement,201);
 assert.equal(view.rows[3].toAmount,65000);assert.equal(view.rows[3].currency,'USD');
 assert.deepEqual(strategyExecutionRows(a,db),trades);assert.deepEqual(executionBases(strategyExecutionRows(a,db)),bases);
 assert.equal(strategyFollowupRows({...a,status:'closed'},db).rows.length,4);
 const changed={...db,entries:db.entries.map(e=>e.id===buy.id?{...e,feeUsd:9}:e)};
 assert.deepEqual(strategyFollowupRows(a,changed).issues.map(x=>x.id),[buy.id]);
 assert.equal(strategyFollowupRows({...a,allocations:[]},db,saved).pendingRemoval,1);
});

test('batch selects explicit new trades only, no duplicate or overwrite, ledger remains unchanged',async()=>{
 const {withNewTradeBatch}=await import('../src/strategy/strategy-tracker-document.mjs');
 const extra={id:'new-funding',accountId,date:'2026-12-03',type:'DEPOSIT',currency:'USD',amount:300,created:2};
 const db={...ledger,entries:[...ledger.entries,extra]},snapshot=structuredClone(db);
 const next=withNewTradeBatch(s,db,[{entryId:extra.id}],tradeSettlement);
 assert.equal(next.allocations.length,1);assert.equal(next.allocations[0].quantity,300);assert.equal(s.allocations.length,0);
 assert.throws(()=>withNewTradeBatch(next,db,[{entryId:extra.id}],tradeSettlement),/이미 배정/);
 assert.throws(()=>withNewTradeBatch(s,db,[{entryId:extra.id},{entryId:extra.id}],tradeSettlement),/이미 배정/);
 assert.throws(()=>withNewTradeBatch(s,db,[{entryId:chosen[0].id}],tradeSettlement));
 assert.deepEqual(db,snapshot);
});

import {loadStoredHistory,combineHistory} from '../src/strategy/strategy-etf-review.mjs';
import {indexRows} from '../src/ledger/pilot-portfolio-history.mjs';
const archived={ticker:'TQQQ',date,close:10,as_traded_close:20,split_factor:2};
function ownerClient(owner,revision=2){
 return {from(table){
  return {select(){return this},eq(){return this},gte(){return this},
   lte(){return {data:[{trading_date:date,close_price:'120',companies:{ticker:'TSLA'}}]}},
   maybeSingle(){return {data:{user_id:owner,module:'research_reference',document_key:'etf_daily_review_20261222_v1',
    format:'PILOT_PUBLIC_HISTORY_V1',revision,rows:[archived]}}}};
 }};
}
test('only signed-in owner reads integrated history and older sample never runs in parallel',async()=>{
 const client=ownerClient('self');
 assert.deepEqual(await loadStoredHistory(client,null),[]);
 await assert.rejects(loadStoredHistory(client,'other'));
 await assert.rejects(loadStoredHistory(ownerClient('self',1),'self'));
 const db=await loadStoredHistory(client,'self');
 assert.equal(db.length,2);assert.equal(db[0].split_factor,2);assert.equal(db[1].as_traded_close,120);
 assert.ok(db.every(r=>r.privateHistory));
});
test('one price per symbol and day, newer publication wins and stored gaps remain',()=>{
 const pub={...archived,close:20,split_factor:1};
 const extra={ticker:'USD',date,close:2,as_traded_close:2};
 assert.deepEqual(combineHistory([pub],[archived,extra]),[pub,extra]);
 assert.deepEqual(combineHistory([],[archived]),[archived]);
 assert.equal(extra.split_factor,undefined);
});
test('stored daily prices feed the same strategy history without adding cash or a duplicate position',()=>{
 const rows=[...q].map(([ticker,v])=>({ticker,date,close:v.price,as_traded_close:v.price,split_factor:1,privateHistory:true}));
 const merged=combineHistory(rows.slice(0,1),rows);
 const h=strategyHistory(s,ledger,indexRows(merged),{end:date,exactDay:true});
 near(h[0].valueUsd,r.valueUsd);
 assert.equal(strategyHistory(s,ledger,indexRows(merged.slice(1)),{end:date,exactDay:true})[0].valueUsd,null);
});
test('concurrent readers share a single authenticated history request and isolate owner changes',async()=>{
 const client=ownerClient('a'),original=client.from;let reads=0;
 client.from=t=>{if(t==='investlab_phase2_documents')reads++;return original(t)};
 await Promise.all([loadStoredHistory(client,'a'),loadStoredHistory(client,'a')]);
 assert.equal(reads,1);
 await assert.rejects(loadStoredHistory(client,'b'));
 assert.equal(reads,2);
});
import {allocatedTradingCost,withStrategyCosts} from '../src/strategy/strategy-tracker-comparison-view.mjs';
test('settled manual, imported and effective prices distinguish explicit zero from unknown costs',()=>{
 const base={type:'BUY',qty:10,price:30,currency:'USD'};
 assert.equal(allocatedTradingCost(base,10),null);
 assert.equal(allocatedTradingCost({...base,feeUsd:0},10),0);
 assert.equal(allocatedTradingCost({...base,feeUsd:2},5),1);
 assert.equal(allocatedTradingCost({...base,settlementAmount:302},5),1);
 assert.equal(allocatedTradingCost({...base,type:'SELL',settlementAmount:298},10),2);
 near(allocatedTradingCost({...base,price:30.2,executionPrice:30,commissionUsd:2},5),1);
 assert.equal(allocatedTradingCost({...base,price:30.2,executionPrice:30,commissionUsd:4},5),null);
 assert.equal(allocatedTradingCost({...base,settlementAmount:298},10),null);
});
test('cost attribution includes opening sales and purchases, excludes transfers and unassigned quantities',()=>{
 const db={entries:[...ledger.entries,
  {id:'part',accountId,type:'BUY',qty:6,price:100,feeUsd:3,date:'2026-12-01',currency:'USD'},
  {id:'fund',accountId,type:'DEPOSIT',amount:500,date,currency:'USD'}]};
 const a={...s,allocations:[{entryId:'part',quantity:2},{entryId:'fund',quantity:500}]};
 const pts=comparisonChartRows([{date,relativeUsd:0},{date:'2026-12-01',relativeUsd:10}],r,c,s.actualOrigin,{bases});
 const snapshot=JSON.stringify(pts);
 const rows=withStrategyCosts(pts,a,db);
 const initial=chosen.reduce((sum,e)=>sum+e.feeUsd,0);
 near(rows[0].beforeCostUsd,0);
 near(rows[1].costUsd,initial);
 near(rows[2].costUsd,initial+1);
 near(rows.at(-1).beforeCostUsd,c.relativeUsd+initial+1);
 assert.equal(rows.at(-1).relativeUsd,c.relativeUsd);
 assert.equal(JSON.stringify(pts),snapshot);
 assert.equal(withStrategyCosts(pts,{...a,status:'closed'},db),pts);
});
test('missing fee affects only the assigned dates, not earlier observations or net values',()=>{
 const db={entries:[...ledger.entries,{id:'later',accountId,type:'BUY',qty:1,price:100,date:'2026-12-01',currency:'USD'}]};
 const a={...s,allocations:[{entryId:'later',quantity:1}]};
 const rows=withStrategyCosts([{date,relativeUsd:null},{date:'2026-12-01',relativeUsd:30}],a,db);
 assert.ok(rows[0].costUsd>0);assert.equal(rows[0].beforeCostUsd,null);
 assert.equal(rows[1].unpricedTrades,1);assert.equal(rows[1].costUsd,null);
 assert.equal(rows[1].beforeCostUsd,null);assert.equal(rows[1].relativeUsd,30);
});
import {withStrategyRisk} from '../src/strategy/strategy-tracker-comparison-view.mjs';
test('funding-neutral comparison starts before fees, adjusts inflows and outflows and keeps prior peaks',()=>{
 const first={date:'실제 체결',valueUsd:99,benchmarkUsd:100,netFundingUsd:0};
 const daily=[
  {date,valueUsd:149,benchmarkUsd:150,netFundingUsd:50},
  {date:'2026-11-28',valueUsd:109.2,benchmarkUsd:115,netFundingUsd:10},
  {date:'2026-11-29',valueUsd:54.6,benchmarkUsd:115,netFundingUsd:10}];
 const path=withStrategyRisk([first,...daily,{date:'현재',valueUsd:200}],date);
 near(path[0].risk.strategyReturn,-1);
 near(path[1].risk.strategyReturn,-1);
 near(path[1].risk.holdReturn,0);
 near(path[2].risk.strategyReturn,99*149.2/149-100);
 near(path[2].risk.holdReturn,100*155/150-100);
 near(path[2].risk.excess,path[2].risk.strategyReturn-path[2].risk.holdReturn);
 near(path[3].risk.strategyMdd,100*(0.99*149.2/149*0.5-1));
 near(path[3].risk.holdMdd,0);
 assert.ok(!Object.hasOwn(path[4],'risk'));
 assert.deepEqual(withStrategyRisk([first,daily[0]],date),path.slice(0,2));
});
test('no compounding over missing days, incomplete funding or a 366-day window with a clipped start',()=>{
 const first={date:'실제 체결',valueUsd:99,benchmarkUsd:100,netFundingUsd:0};
 const next={...first,date:'2026-11-28'};
 for(const point of [{...first,date,netFundingUsd:null},{...first,date,valueUsd:null},{...first,date,benchmarkUsd:null}]){
  const rows=withStrategyRisk([first,point,next],date);
  assert.equal(rows[1].risk,null);assert.equal(rows[2].risk,null);
 }
 assert.equal(withStrategyRisk([first,next],date)[1].risk,null);
});
