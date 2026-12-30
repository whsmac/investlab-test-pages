import test from 'node:test';
import assert from 'node:assert/strict';
import {createWatchlistRead} from '../src/market/phase15-watchlist-read.mjs';
import {readMissingWatchQuoteResult,watchQuoteView,WatchQuoteIdentityError} from '../src/market/phase15-watchlist-quotes.mjs';
const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
function fixture(){
 let owner=id,cacheOwner=id,status=200,authStatus=200;let requests=0;const calls=[];
 const client={auth:{getUser:async()=>({status:authStatus,data:{user:{id:owner}}})},from(table){calls.push(table);return {select(){return this},eq(){return this},maybeSingle:async()=>table==='investlab_personal_quote_settings'?{status,data:{user_id:cacheOwner,quote_cache:{}}}:{status,data:{user_id:id,watchlist:['SPCX'],updated_at:'2026-12-29T00:00:00Z'}}};}};
 const fetchQuotes=async()=>{requests++;return {quotes:new Map(),errors:[{ticker:'SPCX',error:'Yahoo HTTP 404'}]};};
 const r=createWatchlistRead({getClient:()=>client,quoteView:watchQuoteView,getMissingQuotes:opts=>readMissingWatchQuoteResult({...opts,fetchQuotes})});
 return {r,client,requests:()=>requests,calls,change:x=>{owner=x;},cacheOwner:x=>{cacheOwner=x;},status:x=>{status=x;},authStatus:x=>{authStatus=x;}};
}
test('missing quote owner mismatch clears restored list instead of showing previous account symbols',async()=>{
 const f=fixture();assert.equal(await f.r.open({consent:true}),true);f.change(other);
 await f.r.resolveMissingPrices();assert.equal(f.r.view().status,'inactive');assert.deepEqual(f.r.view().items,[]);assert.equal(f.requests(),0);
});
test('foreign returned quote cache is a scope failure and never triggers public price lookup',async()=>{
 const f=fixture();await f.r.open({consent:true});f.cacheOwner(other);
 await f.r.resolveMissingPrices();assert.equal(f.r.view().count,0);assert.match(f.r.view().message,/인증 확인 실패/);assert.equal(f.requests(),0);
 await assert.rejects(readMissingWatchQuoteResult({client:f.client,userId:id,tickers:['SPCX'],fetchQuotes:async()=>assert.fail()}),WatchQuoteIdentityError);
});
test('ordinary Yahoo no-price response preserves owner list; bare HTTP denied identity or ledger cannot appear restored',async()=>{
 const f=fixture();await f.r.open({consent:true});await f.r.resolveMissingPrices();assert.equal(f.r.view().status,'ready');assert.equal(f.r.view().items[0].quoteCheck,'not-found');assert.equal(f.requests(),1);
 const g=fixture();g.authStatus(403);assert.equal(await g.r.open({consent:true}),false);assert.equal(g.calls.length,0);
 const h=fixture();h.status(403);assert.equal(await h.r.open({consent:true}),false);assert.equal(h.r.view().count,0);
});
test('late identity error after clear and reopen does not remove newer valid view',async()=>{
 const f=fixture();let reject;
 const wait=new Promise((_,r)=>{reject=r;});
 const reader=createWatchlistRead({getClient:()=>f.client,quoteView:watchQuoteView,getMissingQuotes:()=>wait});
 await reader.open({consent:true});const pending=reader.resolveMissingPrices();reader.clear();await reader.open({consent:true});
 reject(new WatchQuoteIdentityError());await pending;assert.equal(reader.view().status,'ready');assert.equal(reader.view().items[0].ticker,'SPCX');
});
