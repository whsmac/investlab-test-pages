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


test('B119/B122 exact own list uses two existing public price routes; no extra owner query, no new ticker or mixed share basis',async()=>{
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
 assert.equal(tsla.source.url,priceSource.url);assert.equal(qld.source.url,PORTFOLIO_PRICE_URL);assert.equal(qld.latest.value,41);assert.equal(qld.change.value,2.5);assert.match(qld.source.label,/분할 반영·배당 제외/);
 assert.equal(pltr.source.url,PORTFOLIO_PRICE_URL);assert.equal(pltr.change.value,10);assert.equal(qqq.latest,null);
 const long=r.view({...opt,period:'3y'});assert.equal(long.items[0].source.url,PORTFOLIO_PRICE_URL);assert.equal(long.items[0].baseline,'2023-12-22');
 assert.equal(long.items[2].baseline,'2023-12-22');
 prices.get('TSLA')[1].close=98;
 assert.equal(r.view({...opt,period:'3y'}).items[0].change,null);
 const ledger=projectUpdateLedger(adaptPhase1({today}),{knownAt:today.toISOString(),sectionViews:new Map([['watchlist',v]])}).find(x=>x.id==='watchlist');
 assert.match(ledger.detail,/기존 종가 확인 3\/4 · 선택 기간 비교 3\/4/);assert.equal(ledger.asOf,null);assert.equal(ledger.collectedAt,null);assert.equal(ledger.lastSuccessAt,null);
 assert.equal(m.calls.length,3);r.clear();assert.equal(r.view(opt).items.length,0);
});

test('B122 exact original adjusted close, reconstructed share price never used for split-crossing return; invalid source/basis rejected',async()=>{
 const {projectWatchlistTickers}=await import('../src/market/phase15-section-editions.mjs');
 const {projectExistingPortfolioPrices,MARKET_TRENDS_PRICE_URL}=await import('../src/market/load-published-portfolio-history.mjs');
 const row=(date,close,factor)=>({ticker:'QLD',date,close,as_traded_close:close*factor,split_factor:factor});
 const today=new Date('2026-12-28T09:00:00Z');
 const data=[row('2023-12-22',20,2),row('2026-12-23',39,2),row('2026-12-24',40,1)];
 const pp=projectExistingPortfolioPrices(data,{today});
 let x=projectWatchlistTickers(['QLD'],{portfolioPrices:pp,period:'3y'})[0];
 assert.equal(x.change.value,100);assert.equal(x.latest.value,40);assert.equal(x.baseline,'2023-12-22');assert.match(x.source.label,/분할 반영·배당 제외/);
 const prices=new Map([['QLD',[{date:'2026-12-23',close:39},{date:'2026-12-24',close:40}]]]);
 const priceSource={url:MARKET_TRENDS_PRICE_URL,label:'canonical'};
 x=projectWatchlistTickers(['QLD'],{prices,priceSource,portfolioPrices:pp,period:'3y'})[0];
 assert.equal(x.change.value,100);
 assert.equal(projectWatchlistTickers(['QLD'],{prices,priceSource:{...priceSource,url:'https://example.com/'},portfolioPrices:pp,period:'3y'})[0].change,null);
 prices.get('QLD')[0].close=78; // then-share reconstructed close conflicts with Yahoo split-adjusted close
 assert.equal(projectWatchlistTickers(['QLD'],{prices,priceSource,portfolioPrices:pp,period:'3y'})[0].change,null);
 pp.series.get('QLD')[0].adjustedClose=999; // reject inconsistent projected raw fields
 assert.equal(projectWatchlistTickers(['QLD'],{portfolioPrices:pp,period:'3y'})[0].latest,null);
});

test('SPCX sparse public reports stay in closed detail without a misleading main chart or owner leakage',async()=>{
 const {Node,descendants,cls}=await import('./helpers/phase15-dom-fixture.mjs');
 const {renderWatchlistRead}=await import('../src/ui/phase15-watchlist-read-ui.mjs');
 const original=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const m=mock({data:{user_id:id,watchlist:['SPCX'],updated_at:'2026-12-26T12:00:00Z'}});
  const r=createWatchlistRead({getClient:()=>m.client}),root=new Node('section');
  renderWatchlistRead(root,r,{period:'1m'});
  assert.ok(!root.textContent.includes('SPCX'));assert.equal(m.calls.length,0);
  assert.equal(await r.open({consent:true}),true);
  renderWatchlistRead(root,r,{period:'1m'});
  assert.match(root.textContent,/SPCX/);assert.match(root.textContent,/공개 종가 4점 · 선택 기간 수익률 아님/);
  assert.equal(descendants(root).filter(n=>n.tag==='svg').length,0);
  const detail=descendants(root).find(n=>n.tag==='details'&&n.textContent.includes('가격·출처 상세'));
  assert.equal(detail.open,false);assert.match(detail.textContent,/2026-12-29 · 154.5 USD · 보고/);
  assert.equal(descendants(detail).filter(n=>n.tag==='a').length,4);
  assert.equal(r.view({period:'1m'}).items[0].change,null);
  assert.equal(m.calls.length,3);
  r.clear();renderWatchlistRead(root,r,{period:'1m'});
  assert.equal(descendants(root).filter(n=>n.tag==='svg').length,0);assert.ok(!root.textContent.includes('SPCX'));
 }finally{globalThis.document=original;}
});


test('SPCX single verified daily-close series uses actual trading days and consistent endpoint/return',async()=>{
 const {publicWatchHistory}=await import('../src/market/phase15-watchlist-close-history.mjs');
 const {projectWatchlistTickers}=await import('../src/market/phase15-section-editions.mjs');
 const h=publicWatchHistory('SPCX');
 assert.equal(h.rows.length,139);assert.equal(h.rows[0].date,'2026-06-12');
 assert.equal(h.rows.at(-1).date,'2026-12-30');assert.equal(h.rows.at(-1).close,151);
 const closed=new Set(['2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25']);
 const expected=[];for(let d=new Date('2026-06-12');d<=new Date('2026-12-30');d.setUTCDate(d.getUTCDate()+1)){const day=d.toISOString().slice(0,10);if(d.getUTCDay()%6&&!closed.has(day))expected.push(day);}
 assert.deepEqual(h.rows.map(r=>r.date),expected);
 const opt={watchHistory:publicWatchHistory,period:'1m'};
 const x=projectWatchlistTickers(['SPCX'],opt)[0];
 assert.equal(x.points.length,22);assert.equal(x.baseline,'2026-11-30');assert.equal(x.points[0].value,137.92);
 assert.equal(x.latest.value,151);assert.equal(x.latest.date,'2026-12-30');
 assert.equal(x.points.at(-1).value,x.latest.value);assert.ok(Math.abs(x.change.value-9.4837587)<1e-6);
 for(const period of ['1d','1w','1m','6m']){const v=projectWatchlistTickers(['SPCX'],{...opt,period})[0];assert.ok(v.change);assert.equal(v.latest.value,151);assert.ok(v.points.length>=2);}
 for(const period of ['1y','3y']){const v=projectWatchlistTickers(['SPCX'],{...opt,period})[0];assert.equal(v.change,null);assert.equal(v.listingDate,'2026-06-12');assert.ok(v.listingChange);assert.equal(v.points.length,139);}
 // Existing valid Phase-1 data keeps its priority, regardless of supplement.
 const prices=new Map([['SPCX',[{date:'2026-12-29',close:154.5},{date:'2026-12-30',close:151}]]]);
 const primary={label:'Phase-1',url:'https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json'};
 const pv=projectWatchlistTickers(['SPCX'],{...opt,prices,priceSource:primary,period:'1d'})[0];
 assert.equal(pv.source.label,'Phase-1');assert.ok(pv.change);
 const gap=new Map([['SPCX',[{date:'2026-11-30',close:137.92},{date:'2026-12-30',close:151}]]]);
 const repaired=projectWatchlistTickers(['SPCX'],{...opt,prices:gap,priceSource:primary})[0];
 assert.equal(repaired.points.length,22);assert.ok(repaired.change);
});

test('SPCX mobile-style watchlist DOM has one line chart and one close-based headline',async()=>{
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const {renderWatchlistRead}=await import('../src/ui/phase15-watchlist-read-ui.mjs');
 const {publicWatchHistory}=await import('../src/market/phase15-watchlist-close-history.mjs');
 const original=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const m=mock({data:{user_id:id,watchlist:['SPCX'],updated_at:'2026-12-26T12:00:00Z'}});
  const reader=createWatchlistRead({getClient:()=>m.client}),root=new Node('section');
  assert.equal(await reader.open({consent:true}),true);
  renderWatchlistRead(root,reader,{watchHistory:publicWatchHistory,period:'1m'});
  assert.match(root.textContent,/151 USD/);assert.match(root.textContent,/\+9\.48 %/);assert.match(root.textContent,/2026-12-30/);
  assert.ok(!root.textContent.includes('공개 종가 4점'));
  assert.equal(descendants(root).filter(n=>n.tag==='svg').length,1);
  assert.equal(descendants(root).filter(n=>n.tag==='polyline').length,1);
  reader.clear();renderWatchlistRead(root,reader,{watchHistory:publicWatchHistory,period:'1m'});
  assert.equal(descendants(root).filter(n=>n.tag==='svg').length,0);
 }finally{globalThis.document=original;}
});
