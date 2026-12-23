import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchSharedPersonalQuotes,cachedQuotes,sharedQuoteUniverse,quoteStatusText,saveSharedQuoteKey,removeSharedQuoteKey} from '../src/market/pilot-shared-personal-quotes.mjs';
import {parseFinnhubQuote,effectivePortfolioPrices,quoteSessionLabel} from '../src/market/pilot-personal-current-quotes.mjs';
const now=()=>Date.parse('2026-11-27T15:00:00Z'),q=parseFinnhubQuote('QLD',{c:70.2,t:now()/1000},now());
function mock(data,{owner='u',conflict=false}={}){const state={writes:[],rpc:0};const chain={update(p){state.writes.push(p);return this},eq(){return this},select(){return this},maybeSingle:async()=>({data:conflict?null:{lease:'l'}}),upsert:async(p)=>{state.writes.push(p);return {}},delete(){return {eq:async()=>({})}}};return {state,client:{auth:{getUser:async()=>({data:{user:{id:owner}}})},rpc:async()=>{state.rpc++;return {data}},from:()=>chain}}}
test('prioritize all holdings and distinguish USD ETF from FX',()=>{const a=sharedQuoteUniverse(['NEW','QLD','USD']);assert.deepEqual(a.slice(0,3),['NEW','QLD','USD']);assert.ok(a.includes('TSLA'));assert.ok(a.length<=30)});
test('unconfigured user with public fetch disabled falls back to closes',async()=>{const {client}=mock({connected:false,claimed:false});const r=await fetchSharedPersonalQuotes({yahooFetcher:null,client,userId:'u',tickers:['QLD'],now,fetcher:()=>{throw Error('unexpected fetch')}});assert.equal(r.connected,false);assert.equal(r.quotes.size,0)});
test('shared cache hit uses no provider request',async()=>{const {client,state}=mock({connected:true,claimed:false,cache:{QLD:q}});const r=await fetchSharedPersonalQuotes({yahooFetcher:null,client,userId:'u',tickers:['QLD'],now,fetcher:()=>{throw Error('unexpected fetch')}});assert.equal(r.quotes.get('QLD').close,70.2);assert.equal(state.writes.length,0)});
test('claim fetches latest quote then saves cache without credentials',async()=>{const {client,state}=mock({connected:true,claimed:true,key:'fake-test-key',lease:'l',cache:{}});const r=await fetchSharedPersonalQuotes({yahooFetcher:null,client,userId:'u',tickers:['QLD'],now,fetcher:async(url,opts)=>{assert.ok(url.endsWith('symbol=QLD'));assert.equal(opts.headers['X-Finnhub-Token'],'fake-test-key');return {ok:true,json:async()=>({c:70.2,t:now()/1000})}}});assert.equal(r.quotes.get('QLD').close,70.2);assert.equal(state.writes[0].quote_cache.QLD.close,70.2);assert.ok(!('api_key' in state.writes[0]))});
test('stale or invalid cached quote falls back to close',()=>{const stale={...q,quoteTime:now()-181000};assert.equal(cachedQuotes({QLD:stale},now()).size,0);const close={close:68.2,date:'2026-11-25'};assert.equal(effectivePortfolioPrices(new Map([['QLD',close]]),new Map([['QLD',stale]]),now()).get('QLD').close,68.2)});
test('HTTP 429 applies retry cooldown and no stale substitution',async()=>{const {client,state}=mock({connected:true,claimed:true,key:'fake-test-key',lease:'l',cache:{QLD:q}});const r=await fetchSharedPersonalQuotes({yahooFetcher:null,client,userId:'u',tickers:['QLD'],now,fetcher:async()=>({ok:false,status:429})});assert.equal(r.quotes.size,0);assert.equal(state.writes[0].next_at,new Date(now()+300000).toISOString())});
test('different login blocked before claim',async()=>{const {client,state}=mock({}, {owner:'other'});await assert.rejects(()=>fetchSharedPersonalQuotes({yahooFetcher:null,client,userId:'u',tickers:['QLD']}));assert.equal(state.rpc,0)});
test('concurrent settings replacement rejects obsolete quote write',async()=>{const {client}=mock({connected:true,claimed:true,key:'fake-test-key',lease:'l',cache:{}},{conflict:true});await assert.rejects(()=>fetchSharedPersonalQuotes({yahooFetcher:null,client,userId:'u',tickers:['QLD'],now,fetcher:async()=>({ok:true,json:async()=>({c:70.2,t:now()/1000})})}))});
test('timestamp label not a verified exchange session',()=>assert.ok(quoteSessionLabel(now()).includes('세션 미확인')));
test('HTTP 403 on one symbol does not suppress other quotes',async()=>{const {client}=mock({connected:true,claimed:true,key:'fake-test-key',lease:'l',cache:{}});const r=await fetchSharedPersonalQuotes({yahooFetcher:null,client,userId:'u',tickers:['BAD','A','B','C','QLD'],now,fetcher:async(url)=>url.endsWith('symbol=BAD')?{ok:false,status:403}:{ok:true,json:async()=>({c:70.2,t:now()/1000})}});assert.equal(r.quotes.get('QLD').close,70.2);assert.equal(r.errors[0].error,'HTTP 403')});

test('Yahoo newer overnight quote wins against stale Finnhub and uses shared cache',async()=>{const t=now(),{client,state}=mock({connected:true,claimed:true,key:'fake-test-key',lease:'l',cache:{}});const q={symbol:'QLD',currency:'USD',marketState:'OVERNIGHT',overnightMarketPrice:{raw:72},overnightMarketTime:{raw:t/1000-60}};const html='<script data-sveltekit-fetched data-url="https://query1.finance.yahoo.com/v7/finance/quote?symbols=QLD&amp;overnightPrice=true">'+JSON.stringify({status:200,body:{quoteResponse:{result:[q]}}})+'</script>';const r=await fetchSharedPersonalQuotes({client,userId:'u',tickers:['QLD'],now,yahooFetcher:async()=>({ok:true,text:async()=>html}),fetcher:async()=>({ok:true,json:async()=>({c:68.15,t:t/1000-3600})})});assert.equal(r.quotes.get('QLD').close,72);assert.equal(state.writes[0].quote_cache.QLD.source,'YAHOO_SESSION')});

test('a previously confirmed regular close survives a temporary provider error',async()=>{const c={ticker:'QLD',close:68.15,currency:'USD',date:'2026-11-25',quoteTime:1795640400000,source:'YAHOO_SESSION',kind:'market_close',session:'REGULAR',marketState:'POST',fallbackReason:'active_quote_unavailable',fetchedAt:now()-3600000};const {client,state}=mock({connected:true,claimed:true,key:'fake-test-key',lease:'l',cache:{QLD:c}});const r=await fetchSharedPersonalQuotes({client,userId:'u',tickers:['QLD'],now,yahooFetcher:async()=>({ok:false,status:503}),fetcher:async()=>({ok:false,status:503})});assert.equal(r.quotes.get('QLD').close,68.15);assert.equal(state.writes[0].quote_cache.QLD.kind,'market_close')});

test('unconfigured user obtains public Yahoo without a Finnhub key or server cache write',async()=>{
 const t=now(),{client,state}=mock({connected:false,claimed:false});
 const q={symbol:'QLD',currency:'USD',marketState:'REGULAR',regularMarketPrice:{raw:72},regularMarketTime:{raw:t/1000-60}};
 const html='<script data-sveltekit-fetched data-url="https://query1.finance.yahoo.com/v7/finance/quote?symbols=QLD&amp;overnightPrice=true">'+JSON.stringify({status:200,body:{quoteResponse:{result:[q]}}})+'</script>';
 let calls=0;const r=await fetchSharedPersonalQuotes({client,userId:'u',tickers:['QLD'],now,yahooFetcher:async(url,opts)=>{calls++;assert.ok(url.endsWith('/QLD/'));assert.equal(opts.credentials,'omit');assert.equal(opts.headers,undefined);return {ok:true,text:async()=>html}},fetcher:()=>{throw Error('Finnhub must not run')}});
 assert.equal(calls,1);assert.equal(r.connected,false);assert.equal(r.quotes.get('QLD').close,72);assert.equal(state.writes.length,0);assert.match(quoteStatusText(r,['QLD'],r.quotes),/Yahoo 공개 시세 1\/1종목/);
});
test('unconfigured Yahoo failure retains public close fallback without asking for key',async()=>{
 const {client,state}=mock({connected:false,claimed:false});const r=await fetchSharedPersonalQuotes({client,userId:'u',tickers:['QLD'],now,yahooFetcher:async()=>({ok:false,status:503}),fetcher:()=>{throw Error('Finnhub must not run')}});
 assert.equal(r.quotes.size,0);assert.equal(state.writes.length,0);assert.match(quoteStatusText(r,['QLD'],r.quotes),/최근 종가/);
});

test('failed shared settings lookup still attempts public Yahoo only after verifying account',async()=>{
 const {client,state}=mock({});client.rpc=async()=>({error:{message:'unavailable'}});
 const q={symbol:'QLD',currency:'USD',marketState:'REGULAR',regularMarketPrice:72,regularMarketTime:now()/1000-60};
 const html='<script data-sveltekit-fetched data-url="https://query1.finance.yahoo.com/v7/finance/quote?symbols=QLD&amp;overnightPrice=true">'+JSON.stringify({status:200,body:{quoteResponse:{result:[q]}}})+'</script>';
 const r=await fetchSharedPersonalQuotes({client,userId:'u',tickers:['QLD'],now,yahooFetcher:async()=>({ok:true,text:async()=>html}),fetcher:()=>{throw Error('must not access personal provider')}});
 assert.equal(r.configurationUnavailable,true);assert.equal(r.quotes.get('QLD').close,72);assert.equal(state.writes.length,0);
});
test('unreachable Yahoo does not suppress successful Finnhub quote',async()=>{
 const {client,state}=mock({connected:true,claimed:true,key:'fake-test-key',lease:'l',cache:{}});
 const r=await fetchSharedPersonalQuotes({client,userId:'u',tickers:['QLD'],now,yahooFetcher:async()=>({ok:false,status:403}),fetcher:async()=>({ok:true,json:async()=>({c:72,t:now()/1000})})});
 assert.equal(r.quotes.get('QLD').close,72);assert.equal(state.writes.length,1);assert.match(quoteStatusText(r,['QLD'],r.quotes),/Yahoo 연결\/응답 확인 필요/);
});
test('individual provider deadline releases delayed promise without cancelling healthy sibling',async()=>{
 const {withQuoteDeadline}=await import('../src/market/pilot-quote-request.mjs');
 const parent=new AbortController();
 const results=await Promise.allSettled([withQuoteDeadline(parent.signal,15,()=>new Promise(()=>{})),withQuoteDeadline(parent.signal,100,async()=>42)]);
 assert.equal(results[0].status,'rejected');assert.deepEqual(results[1],{status:'fulfilled',value:42});assert.equal(parent.signal.aborted,false);
});
test('account cancellation aborts an in-flight individual quote request',async()=>{
 const {withQuoteDeadline}=await import('../src/market/pilot-quote-request.mjs');const parent=new AbortController();
 const req=withQuoteDeadline(parent.signal,1000,()=>new Promise(()=>{}));parent.abort();await assert.rejects(req);
});

test('a hanging Yahoo request cannot erase an independently successful Finnhub result',async()=>{
 const {client,state}=mock({connected:true,claimed:true,key:'fake-test-key',lease:'l',cache:{}});
 const r=await fetchSharedPersonalQuotes({client,userId:'u',tickers:['QLD'],now,yahooFetcher:()=>new Promise(()=>{}),fetcher:async()=>({ok:true,json:async()=>({c:72,t:now()/1000})})});
 assert.equal(r.quotes.get('QLD').close,72);assert.equal(state.writes[0].quote_cache.QLD.close,72);
});
