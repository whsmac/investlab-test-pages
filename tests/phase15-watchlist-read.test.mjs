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
