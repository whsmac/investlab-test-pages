import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,parseFeed} from '../scripts/phase15-account-collect.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {readReleases,readAccountHistory} from '../src/market/phase15-account-history.mjs';
import {readPage} from '../src/market/phase15-account-read.mjs';
const now=new Date('2026-12-29T06:00:00Z'),day='2026-12-28';
const csv=tail=>Buffer.from('date,value,rating\n2026-12-28,50,Neutral\n'+tail);
test('a provisional tail cannot hide a completed sentiment revision or become an observation',async()=>{
 const load=async(feed,end)=>({url:dailyUrl(feed,end),body:csv('2026-12-29,60,Greed'),retrievedAt:now.toISOString()});
 const cfg={now,feeds:['sentiment'],load};
 const {audit,documents}=await collect(cfg);
 assert.equal(audit[0].status,'preclose-retry');
 assert.equal(audit[0].pending,'2026-12-29');
 assert.deepEqual(documents.map(d=>[d.payload.asOf,d.payload.state]),[[day,'revision']]);
 assert.deepEqual((await collect({...cfg,seen:documents})).documents,[]);
 assert.equal((await parseFeed('sentiment',csv('2026-12-29,60,Greed'),'2026-12-29')).rows.length,2);
});
test('bad category, multiple future rows, invalid calendar and range still fail',async()=>{
 for(const s of ['29,60,Fear','29,110,Extreme Greed','30,60,Greed','29,60,Greed\n2026-12-29,60,Greed','32,60,Greed']){
  await assert.rejects(parseFeed('sentiment',csv('2026-12-'+s),day));
 }
 await assert.rejects(parseFeed('sentiment',Buffer.from('date,value,rating\n2026-12-29,60,Greed'),day));
 await assert.rejects(parseFeed('comp',Buffer.from('observation_date,NASDAQCOM\n2026-12-29,100\n'),day));
});
const auth={getUser:async()=>({data:{user:{id:'a'}}})};
const mock=(query)=>({auth,from(){return {select(_,opt){this.exact=opt?.count;return this},eq(){return this},
 like(_,p){this.prefix=p;return this},lt(_,k){this.before=k;return this},order(){return this},
 range(){return this.prefix==='p15release%'?query(this):{data:[],count:0}},
 in(_,keys){this.keys=keys;return this},limit(){return query(this)}
}}});
const rows=Array.from({length:5},(_,i)=>({user_id:'a',module:'research_reference',revision:1,document_key:'p15release20261228_'+(5-i),
 payload:{format:'P15_RELEASE_1',file:'DJIA.csv',id:'dow',asOf:day,published:day,url:'https://example.org',series:'test',kind:'관측',unit:'pt',value:i}}));
test('capped release pages retain all documents and reject a silently truncated tail',async()=>{
 let calls=0;
 const client=mock(({exact,before})=>{
  assert.equal(exact,'exact');calls++;
  const left=rows.filter(d=>!before||d.document_key<before);
  return {count:left.length,data:left.slice(0,2)};
 });
 assert.equal((await readReleases(client,()=>true,{now:+now})).length,5);
 assert.equal(calls,3);
 for(const count of [0,4,5])await assert.rejects(readReleases(mock(({before})=>before?{count,data:[]}:{data:rows.slice(0,1),count:5}),()=>true));
});
test('archive only retries the missing keys and refuses an incomplete or foreign set',async()=>{
 for(const foreign of [false,true]){
  const calls=[];
  const c=mock(({keys})=>{
   calls.push(keys);
   const data=keys.slice(1).map(document_key=>({document_key,user_id:foreign?'b':'a',module:'research_reference',revision:1,payload:{body:'AA'}}));
   return {data};
  });
  await assert.rejects(readAccountHistory(c,()=>true));
  assert.equal(calls.length,foreign?1:2);
  if(!foreign)assert.deepEqual(calls[1],[calls[0][0]]);
 }
});
test('thrown auth errors do not retry even if represented as TypeError',async()=>{
 for(const status of [401,403]){
  let n=0;
  const r=await readPage(async()=>{n++;throw Object.assign(new TypeError(),{response:{status}})},()=>true);
  assert.equal(r.status,status);assert.equal(n,1);
 }
});
import {compareIndexCloses} from '../scripts/phase15-account-collect.mjs';
test('two-decimal Nasdaq check keeps raw precision, missing dates and differences separate',()=>{
 const giw=[{date:day,value:11.23456},{date:'2026-12-29',value:20.132}];
 const fred=[{date:'2026-12-24',value:3},{date:day,value:11.23},{date:'2026-12-29',value:20.14}];
 const result=compareIndexCloses('sox',fred,giw);
 assert.equal(result.commonDays,2);
 assert.equal(result.differences,1);
 assert.equal(result.lastDifference,'2026-12-29');
 assert.equal(giw[0].value,11.23456);
 assert.equal(compareIndexCloses('comp',fred,[]).lastCommon,null);
 assert.throws(()=>compareIndexCloses('nq',fred,giw));
});
