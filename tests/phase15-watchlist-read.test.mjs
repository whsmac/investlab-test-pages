import test from 'node:test';
import assert from 'node:assert/strict';
import {createWatchlistRead} from '../src/market/phase15-watchlist-read.mjs';
const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
function mock({data={user_id:id,watchlist:['TSLA','QQQ','VIX','QQQ','bad!'],updated_at:'2026-12-26T12:00:00Z'},identities=[id,id],error=null,wait=null}={}){
 const calls=[],client={auth:{getUser:async()=>({data:{user:{id:identities.shift()||id}}})},from(table){calls.push(['from',table]);return {select(fields){calls.push(['select',fields]);return {eq(key,val){calls.push(['eq',key,val]);return {maybeSingle:async()=>{if(wait)await wait;return {data,error};}};}};}};}};
 return {client,calls};
}
test('D06 only watchlist JSON projection, exact owner twice, stored order, explicit exclusion and no edit',async()=>{
 const m=mock(),r=createWatchlistRead({getClient:()=>m.client});assert.equal(await r.open(),false);assert.equal(m.calls.length,0);
 assert.equal(await r.open({consent:true}),true);assert.deepEqual(m.calls,[['from','investlab_pilot_ledger_documents'],['select','user_id,watchlist:payload->watchlist,updated_at'],['eq','user_id',id]]);
 assert.deepEqual(r.view().items.map(x=>x.ticker),['TSLA','QQQ']);assert.equal(r.view().omitted,3);assert.equal(r.edit,undefined);
 r.clear();assert.deepEqual(r.view().items,[]);assert.equal(r.view().updatedAt,null);
});
test('D06 refuses wrong owner, changed identity, malformed response and errors',async()=>{
 for(const args of [{data:{user_id:other,watchlist:['QQQ'],updated_at:'2026-12-26T12:00:00Z'}},{identities:[id,other]},{data:{user_id:id,watchlist:'QQQ',updated_at:'2026-12-26T12:00:00Z'}},{error:{message:'fixture'}}]){
  const m=mock(args),r=createWatchlistRead({getClient:()=>m.client});assert.equal(await r.open({consent:true}),false);assert.deepEqual(r.view().items,[]);
 }
});
test('D06 missing saved ledger separate from empty list; late read is discarded',async()=>{
 const m=mock({data:null}),r=createWatchlistRead({getClient:()=>m.client});assert.equal(await r.open({consent:true}),true);assert.match(r.view().message,/기록 없음/);
 let finish;const wait=new Promise(resolve=>finish=resolve),n=mock({wait}),s=createWatchlistRead({getClient:()=>n.client});const pending=s.open({consent:true});await new Promise(resolve=>setImmediate(resolve));s.clear();finish();assert.equal(await pending,false);assert.deepEqual(s.view().items,[]);
});


test('B119 exact own list uses two existing public price routes; no extra owner query, no new ticker or split crossing',async()=>{
 const {PORTFOLIO_PRICE_URL,projectExistingPortfolioPrices}=await import('../src/market/load-published-portfolio-history.mjs');
 const {projectUpdateLedger}=await import('../src/market/phase15-update-ledger.mjs');
 const {adaptPhase1}=await import('../src/market/phase15-model.mjs');
 const today=new Date('2026-12-28T09:00:00Z');
 const m=mock({data:{user_id:id,watchlist:['TSLA','QLD','PLTR','QQQ','VIX'],updated_at:'2026-12-26T12:00:00Z'}}),r=createWatchlistRead({getClient:()=>m.client});
 const row=(ticker,date,close,split_factor=1)=>({ticker,date,close,as_traded_close:close*split_factor,split_factor});
 const pp=projectExistingPortfolioPrices([row('PLTR','2023-12-22',10),row('PLTR','2026-12-23',100),row('PLTR','2026-12-24',110),row('QLD','2026-12-23',40,2),row('QLD','2026-12-24',41),row('TSLA','2023-12-22',20),row('TSLA','2026-12-23',100),row('TSLA','2026-12-24',99),row('BITU','2026-12-24',10)],{today});
 const prices=new Map([['TSLA',[{date:'2026-12-23',close:100},{date:'2026-12-24',close:99}]]]);
 const priceSource={label:'기존 시장동향',url:'https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json'},opt={prices,priceSource,portfolioPrices:pp,period:'1d'};
 assert.equal(r.view(opt).items.length,0);
 await r.open({consent:true});
 const v=r.view(opt);assert.equal(v.count,4);assert.equal(v.omitted,1);assert.deepEqual(v.items.map(x=>x.ticker),['TSLA','QLD','PLTR','QQQ']);
 const [tsla,qld,pltr,qqq]=v.items;
 assert.equal(tsla.source.url,priceSource.url);assert.equal(qld.source.url,PORTFOLIO_PRICE_URL);assert.equal(qld.latest.value,41);assert.equal(qld.change,null);assert.match(qld.status,/분할계수/);
 assert.equal(pltr.source.url,PORTFOLIO_PRICE_URL);assert.equal(pltr.change.value,10);assert.equal(qqq.latest,null);
 const long=r.view({...opt,period:'3y'});assert.equal(long.items[0].source.url,PORTFOLIO_PRICE_URL);assert.equal(long.items[0].baseline,'2023-12-22');
 assert.equal(long.items[2].baseline,'2023-12-22');
 prices.get('TSLA')[1].close=98;
 assert.equal(r.view({...opt,period:'3y'}).items[0].change,null);
 const ledger=projectUpdateLedger(adaptPhase1({today}),{knownAt:today.toISOString(),sectionViews:new Map([['watchlist',v]])}).find(x=>x.id==='watchlist');
 assert.match(ledger.detail,/기존 종가 확인 3\/4 · 선택 기간 비교 2\/4/);assert.equal(ledger.asOf,null);assert.equal(ledger.collectedAt,null);assert.equal(ledger.lastSuccessAt,null);
 assert.equal(m.calls.length,3);r.clear();assert.equal(r.view(opt).items.length,0);
});
