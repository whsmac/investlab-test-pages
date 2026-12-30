import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {flowOverviewReference} from '../src/market/phase15-flow-overview-reference.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {FINRA_REFERENCE} from '../src/market/phase15-finra-reference.mjs';
import {createWatchlistRead} from '../src/market/phase15-watchlist-read.mjs';
import {readMissingWatchQuotes,watchQuoteView} from '../src/market/phase15-watchlist-quotes.mjs';
const id='11111111-1111-4111-8111-111111111111',now=Date.parse('2026-12-30T00:00:00Z');
const q=(ticker,close=20)=>({ticker,close,currency:'USD',date:'2026-12-29',quoteTime:Date.parse('2026-12-29T21:00:00Z'),source:'YAHOO_SESSION',kind:'market_close',session:'REGULAR',marketState:'CLOSED',fetchedAt:now});
test('desktop layout widens the same approved DOM and mobile retains one-column content',()=>{
 const css=readFileSync('src/ui/phase15-mobile.css','utf8'),js=readFileSync('src/ui/phase15-mobile.mjs','utf8');
 assert.match(css,/@media\(min-width:701px\)[\s\S]*#il-markets-b198 #mb-screen\{max-width:none;[\s\S]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(min-width:1100px\)[\s\S]*\[data-page="inventory"\]\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:700px\)[\s\S]*\.indicator-grid[\s\S]*grid-template-columns:minmax\(0,1fr\)/);
 assert.match(js,/\['home','브리핑'[\s\S]*\['market','시장 흐름'[\s\S]*\['chips','반도체'[\s\S]*\['all','전체 지표'/);
});
test('existing public flow references keep scope, publication and uncertainty separate; no mutation or daily value',()=>{
 for(const key of ['retail_buying','institutional_buying','pension_buying']){
  const item={...byId.get(key),rows:[]},refs=flowOverviewReference(item);
  assert.ok(refs.length>=2);assert.ok(refs.every(x=>x.basis.includes('보도')&&x.source&&x.url&&x.kind&&x.note));assert.deepEqual(item.rows,[]);
 }
 const f=flowOverviewReference(byId.get('margin_debt'))[0];assert.equal(f.value,FINRA_REFERENCE.rows[0][1]);assert.match(f.basis,/기준월/);
 const fallback=flowOverviewReference({...byId.get('algo_buying'),reportedFields:[{value:999}]});assert.equal(fallback.length,1);assert.equal(fallback[0].value,16.5);assert.match(fallback[0].note,/실제 순매수 아님/);
 const reports=[{id:'algo_buying',date:'2026-11-17',published:'2026-11-17',url:'https://www.tickmill.com/blog/example',value:1},{id:'algo_buying',date:'2026-12-01',published:'2026-12-01',url:'https://www.tickmill.com/blog/example-2',value:2}];
 const c=flowOverviewReference({...byId.get('algo_buying'),rows:[]},[{key:'dated-reports',proof:'exact-receipt',reports}])[0];
 assert.equal(c.value,2);assert.match(c.note,/실제 순매수 아님/);
});
function clientFor(cache,watchlist=['TSLA','SPCX']){
 const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id}}})},from(table){calls.push(['from',table]);return {select(fields){calls.push(['select',fields]);return {eq(k,v){assert.equal(v,id);return {maybeSingle:async()=>({data:table==='investlab_personal_quote_settings'?{user_id:id,quote_cache:cache}:{user_id:id,watchlist,updated_at:'2026-12-29T00:00:00Z'}})};}};}};}};
 return {client,calls};
}
test('SPCX uses shared cache first; only unresolved symbol uses the exact existing Yahoo adapter',async()=>{
 const {client,calls}=clientFor({SPCX:q('SPCX')});
 let requested=[];
 const result=await readMissingWatchQuotes({client,userId:id,tickers:['SPCX','QQQ'],now:()=>now,fetchQuotes:async({tickers})=>{requested=tickers;return {quotes:new Map([['QQQ',q('QQQ',22)],['SPCX',q('SPCX',99)]])};}});
 assert.deepEqual(requested,['QQQ']);assert.equal(result.get('SPCX').close,20);assert.equal(result.get('QQQ').close,22);
 assert.deepEqual(calls,[['from','investlab_personal_quote_settings'],['select','user_id,quote_cache']]);
 assert.equal(watchQuoteView('SPCX',result.get('SPCX'),now).kind,'market_close');
 assert.equal(watchQuoteView('SPCX',result.get('QQQ'),now),null);
});
test('watchlist only supplements missing, historical returns unmodified; repeated render and clear never reuse another account quote',async()=>{
 const {client}=clientFor({});let calls=0;
 const r=createWatchlistRead({getClient:()=>client,quoteView:(t,quote)=>watchQuoteView(t,quote,now),getMissingQuotes:async({tickers})=>{calls++;assert.deepEqual(tickers,['SPCX']);return new Map([['SPCX',q('SPCX')]]);}});
 await r.open({consent:true});
 const options={prices:new Map([['TSLA',[{date:'2026-12-29',close:100}]]]),priceSource:{label:'existing',url:'https://example.com/'}};
 await r.resolveMissingPrices(options);await r.resolveMissingPrices(options);
 assert.equal(calls,1);const [tsla,spcx]=r.view(options).items;
 assert.equal(tsla.latest.value,100);assert.equal(spcx.latest,null);assert.equal(spcx.change,null);assert.equal(spcx.quote.value,20);
 r.clear();assert.deepEqual(r.view(options).items,[]);
});
test('late quote after owner list clear is discarded; no stale quote or second fetch can appear',async()=>{
 const {client}=clientFor({},['SPCX']);
 let finish;const wait=new Promise(resolve=>finish=resolve);
 const r=createWatchlistRead({getClient:()=>client,quoteView:(t,quote)=>watchQuoteView(t,quote,now),getMissingQuotes:async()=>wait});
 await r.open({consent:true});
 const pending=r.resolveMissingPrices();r.clear();finish(new Map([['SPCX',q('SPCX')]]));await pending;
 assert.deepEqual(r.view().items,[]);assert.equal(r.view().status,'inactive');
});
test('quote supplementation does not inflate historical price or return count in the daily ledger',async()=>{
 const {projectUpdateLedger}=await import('../src/market/phase15-update-ledger.mjs');
 const {adaptPhase1}=await import('../src/market/phase15-model.mjs');
 const knownAt=new Date(now).toISOString();
 const row=projectUpdateLedger(adaptPhase1({today:new Date(now)}),{knownAt,sectionViews:new Map([['watchlist',{status:'ready',count:1,items:[{ticker:'SPCX',latest:null,change:null,quote:watchQuoteView('SPCX',q('SPCX'),now)}]}]])}).find(x=>x.id==='watchlist');
 assert.match(row.detail,/기존 종가 확인 0\/1 · 선택 기간 비교 0\/1 · 공통 시세 별도 보완 1개/);
 assert.equal(row.asOf,null);assert.equal(row.lastSuccessAt,null);
});
test('CTA supplemental restored facts show only newest unconflicted report scenarios and never create a time series',()=>{
 const item={...byId.get('algo_buying'),rows:[]};
 const f=(sourceDate,label,value)=>({id:'algo_buying',target:null,label,kind:'scenario-estimate',values:[value],unit:'USD 십억',asOf:null,sourceDate,dateKind:'보도일',source:'Goldman Sachs CTA 모델 · Neil K Sethi 보도',url:'https://example.com/cta',note:'조건부 전망'});
 const facts=[f('2026-12-18','미국 주식 향후 1주 CTA 순매수 전망 · 상승',1),f('2026-12-22','미국 주식 향후 1주 CTA 순매수 전망 · 상승',2),f('2026-12-22','미국 주식 향후 1주 CTA 순매수 전망 · 횡보',3),f('2026-12-22','미국 주식 향후 1주 CTA 순매수 전망 · 횡보',4)];
 const refs=flowOverviewReference(item,[],[],facts);
 assert.equal(refs.length,1);assert.equal(refs[0].value,2);assert.match(refs[0].basis,/2026-12-22/);assert.deepEqual(item.rows,[]);
});

test('explicit list refresh reuses only still-valid quotes of the freshly verified same owner and remaining ticker',async()=>{
 let owner=id,tickers=['SPCX','QQQ'],at=now,requests=[];
 const client={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({
  select(){return this},eq(){return this},maybeSingle:async()=>({data:{user_id:owner,watchlist:tickers,updated_at:'2026-12-29T00:00:00Z'}})
 })};
 const r=createWatchlistRead({getClient:()=>client,quoteView:(t,v)=>watchQuoteView(t,v,at),getMissingQuotes:async({tickers})=>{
  requests.push(tickers);return new Map(tickers.map(t=>[t,q(t)]));
 }});
 await r.open({consent:true});await r.resolveMissingPrices();
 tickers=['SPCX','A'];await r.open({consent:true});await r.resolveMissingPrices();
 assert.deepEqual(requests,[['SPCX','QQQ'],['A']]);
 assert.deepEqual(r.view().items.map(x=>x.ticker),tickers);
 owner='22222222-2222-4222-8222-222222222222';await r.open({consent:true});
 assert.ok(r.view().items.every(x=>!x.quote));await r.resolveMissingPrices();
 assert.deepEqual(requests.at(-1),tickers);
 at+=8*86400000;await r.open({consent:true});await r.resolveMissingPrices();
 assert.deepEqual(requests.at(-1),tickers);assert.equal(requests.length,4);
});
test('existing out-of-scope symbols have an explicit price-route reason without new provider calls',async()=>{
 const {client}=clientFor({},['SPCX','^NDX','BTC=F']);let calls=0;
 const r=createWatchlistRead({getClient:()=>client,quoteView:watchQuoteView,getMissingQuotes:async({tickers})=>{
  calls++;assert.deepEqual(tickers,['SPCX']);return {quotes:new Map(),checks:new Map([['SPCX','rate-limited']]),limited:true};
 }});
 await r.open({consent:true});await r.resolveMissingPrices();
 assert.equal(calls,1);assert.deepEqual(r.view().items.map(x=>x.quoteCheck),['rate-limited','unsupported-symbol','unsupported-symbol']);
 assert.equal(r.view().items[1].quoteChecked,false);
});

test('malformed individual quote timestamp does not discard valid existing or returned sibling quotes',async()=>{
 const bad={...q('SPCX'),quoteTime:-1e20};
 const {client}=clientFor({SPCX:bad,QQQ:q('QQQ',22)});
 let requested;
 const result=await readMissingWatchQuotes({client,userId:id,tickers:['SPCX','QQQ','A'],now:()=>now,fetchQuotes:async({tickers})=>{
  requested=tickers;return {quotes:new Map([['SPCX',bad],['A',q('A',25)]])};
 }});
 assert.deepEqual(requested,['SPCX','A']);assert.equal(result.get('QQQ').close,22);assert.equal(result.get('A').close,25);
 assert.equal(result.has('SPCX'),false);assert.equal(watchQuoteView('SPCX',bad,now),null);
});

test('SPCX shows the verified dated reported close separately when existing live/cache route is unavailable',async()=>{
 const {client}=clientFor({},['SPCX']);
 let found=false;
 const r=createWatchlistRead({getClient:()=>client,quoteView:(t,quote)=>watchQuoteView(t,quote,now),getMissingQuotes:async()=>found?new Map([['SPCX',q('SPCX',155)]]):new Map()});
 await r.open({consent:true});await r.resolveMissingPrices();
 let x=r.view().items[0];
 assert.equal(x.latest,null);assert.equal(x.change,null);assert.equal(x.quote,null);
 assert.equal(x.reportedClose.value,154.50);assert.equal(x.reportedClose.date,'2026-12-29');
 found=true;await r.open({consent:true});await r.resolveMissingPrices();
 x=r.view().items[0];assert.equal(x.quote.value,155);assert.equal(x.reportedClose,null);
});
