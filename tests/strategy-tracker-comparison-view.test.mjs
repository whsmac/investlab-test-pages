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

import {reviewWindow,sampleRows,loadPrivateSample,privateSampleNote} from '../src/strategy/strategy-etf-review.mjs';
const tickers=['USD','BITU','TQQQ','QLD'];
const sample={format:'INVESTLAB_ETF_PRIVATE_SAMPLE_V1',period:['2026-11-27','2026-12-20'],
 observedThrough:'2026-12-18',collectedDayKst:'2026-12-22',source:'OHLC.io public coverage',currency:'USD',basis:'as_traded',
 researchOnly:true,redistribute:false,splitHistoryComplete:false,pointInTimeVerified:false,splitEventsInSample:[],
 sourceUrls:Object.fromEntries(tickers.map(t=>[t,'https://ohlc.io/coverage/'+(t==='TQQQ'?'xnas':'arcx')+'-'+t.toLowerCase()])),
 rows:tickers.flatMap(ticker=>[14,15,16,17,18].map(d=>({ticker,date:'2026-12-'+d,close:10})))};
test('separate private sample rejects dates, tickers, duplicates, nonpositive and adjusted prices',()=>{
 assert.equal(sampleRows(sample).length,20);
 for(const patch of [{date:'2026-12-19'},{date:'2026-12-15'},{ticker:'OTHER'},{close:0}]){
  const x=structuredClone(sample);Object.assign(x.rows[0],patch);assert.throws(()=>sampleRows(x));
 }
 assert.throws(()=>sampleRows({...sample,basis:'adjusted'}));
 assert.throws(()=>sampleRows({...sample,splitEventsInSample:[{}]}));
});
test('private comparison uses only matching observations without carry, never claims complete performance',()=>{
 const l={...ledger,entries:[{id:'cash',accountId,date:'2026-11-26',type:'DEPOSIT',currency:'USD',amount:10000},...ledger.entries]};
 const fresh=startActualStrategy({doc:{version:1,strategies:[]},ledger:l,accounts,accountId,date,entryIds:chosen.map(x=>x.id),name:'review',mode:'growth',value:20,id:'one'});
 const existing=[{ticker:'TSLA',date:'2026-12-15',close:120}];
 const result=reviewWindow({doc:fresh,ledger:l,etf:sample,existing});
 assert.deepEqual(result.matchedDates,['2026-12-15']);
 assert.equal(result.performanceVerified,false);
 assert.match(privateSampleNote({etf:sample,existing},fresh,l,fresh.strategies[0]),/1일 대조/);
 assert.equal(privateSampleNote(null,doc,l,s),'');
});
test('other-owner sample fails before benchmark read',async()=>{
 const query={select(){return this},eq(){return this},maybeSingle(){return {data:{user_id:'other'}}}};
 await assert.rejects(loadPrivateSample({from:()=>query},'self',doc),/ETF/);
});
test('authenticated sample reads only stored closes and ignores other strategies',async()=>{
 const calls=[];
 const client={from(table){
  calls.push(table);
  const query={select(){return this},eq(){return this},gte(){return this},
   lte(){return {data:[{companies:{ticker:'TSLA'},trading_date:'2026-12-15',close_price:'120'}]}},
   maybeSingle(){return {data:{user_id:'self',module:'research_reference',document_key:'etf_daily_review_20261222_v1',revision:1,payload:sample}}}};
  return query;
 }};
 assert.equal(await loadPrivateSample(client,null,doc),null);
 const result=await loadPrivateSample(client,'self',doc);
 assert.deepEqual(result.existing,[{ticker:'TSLA',date:'2026-12-15',close:120}]);
 assert.deepEqual(calls,['investlab_phase2_documents','market_price_observations']);
 assert.equal(privateSampleNote(result,doc,ledger,{...s,id:'other'}),'');
});
