import test from 'node:test';
import assert from 'node:assert/strict';
import {collectChips,CHIP_INDEX} from '../scripts/phase15-chip-intake.mjs';
import {collect,privateSql} from '../scripts/phase15-account-collect.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
import {bars} from '../src/ui/phase15-mobile-charts.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {readAccountBundle,createRestoreTask} from '../src/market/phase15-account-restore.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';

// All future prices, availability and disclosures below are synthetic.
const now=new Date('2027-04-12T22:30Z');
const page='https://www.trendforce.com/presscenter/news/20270412-20000.html';
const quantity="TrendForce estimates that global enterprise SSD suppliers’ inventories stood at 1,200 to 1,540 units as of the end of Q1 2027.";
const prior='TrendForce estimates that global enterprise SSD suppliers held 884 units in stock at the end of 4Q2026.';
const price='Server DRAM contract prices rose by 1–4% quarter-over-quarter in 1Q27.';
const run=(lines,{reuse=['contracts','hbm'],seen=[],calls=[]}={})=>collectChips({now,reuse,seen,load:async url=>{
 calls.push(url);
 const html=url===CHIP_INDEX?'<a class="title-link" href="/presscenter/news/20270412-20000.html"><strong>SSD inventories</strong></a>':
  '<link rel="canonical" href="'+page+'">"datePublished":"2027-04-12T12:30:00+08:00"<article>'+lines.map(l=>'<p>'+l+'</p>').join('')+'</article>';
 return {url,retrievedAt:now.toISOString(),body:Buffer.from(html)};
}});
const user=id=>({data:{user:{id}}});
function client(docs){
 return {auth:{getUser:async()=>user('test')},from(){return {
  select(){return this},eq(){return this},order(){return this},like(_,p){this.prefix=p.slice(0,-1);return this},
  range(){const data=docs.filter(d=>d.document_key.startsWith(this.prefix)).map(d=>({...d,module:'research_reference',user_id:'test',revision:1}));return {count:data.length,data};}
 }}};
}
test('price reuse still finds inventory. Same article once and intact quantity after restore across year boundary',async()=>{
 const calls=[],lines=[prior,quantity,price];
 const {documents,audit}=await run(lines,{calls});
 assert.deepEqual(calls,[CHIP_INDEX,page]);assert.equal(documents.length,2);
 assert.ok(audit.some(r=>r.feed==='contracts'&&r.status==='phase1-reuse'));
 assert.match(privateSql(documents).append,/on conflict do nothing/);
 const restored=await readReleases(client(documents),()=>true,{now:+now});
 const [series]=quantitySeries(restored);
 assert.deepEqual(series.rows.map(r=>r.lo),[undefined,undefined,884,1200]);
 assert.equal(series.rows[3].hi,1540);
 assert.match(bars(series.rows,series.unit),/26\.4Q.*27\.1Q/s);
 assert.equal((await run(lines,{seen:documents})).documents.length,0);
 assert.equal((await run(lines,{reuse:['hbm']})).documents.length,3);
 assert.equal((await run(lines,{reuse:['inventory','hbm']})).documents.length,1);
 calls.length=0;await run(lines,{calls,reuse:['inventory','contracts','hbm']});assert.deepEqual(calls,[]);
});
test('quarterly counts require a completed quarter, supplier attribution, unambiguous units and report type',async()=>{
 for(const line of [quantity.replace('suppliers','clients'),quantity.replace('2027','2028'),quantity.replace('1,200','1,20'),
  quantity.replace('units','weeks'),quantity.replace('stood at','are expected to reach'),quantity.replace('global','US'),
  quantity.replace('1,540','1,050'),quantity.replace('units','Gb of shipments')]){
  assert.deepEqual((await run([line])).documents,[]);
 }
 const both=(await run([prior,quantity])).documents.map(d=>d.payload);
 for(const patch of [{source:'other'},{kind:'보고'},{unit:'Gb'},{quarter:'2028-Q1'},{product:'dram'}]){
  assert.deepEqual(quantitySeries([both[0],{...both[1],...patch}]),[]);
 }
 assert.deepEqual(quantitySeries([...both,{...both[1],high:1600}]),[]);
});
function identityTask(auth){
 const timers=[],requests=[],client={auth:{getUser:auth}};
 const task=createRestoreTask(async(current,resume,defer)=>{
  try{
   const r=await readAccountBundle(client,current,{resume,history:async(c,ok,id)=>{requests.push(id);return ['file']},extra:async()=>[]});
   return r.files;
  }catch(e){return defer(e)?'retry':'stop';}
 },{set:(cb,ms)=>timers.push({cb,ms}),unset:()=>{}});
 return {task,timers,requests};
}
test('transient identity failures restart with no stale identity on reconnection, never retry access denials',async()=>{
 let count=0;
 const {task,timers,requests}=identityTask(async()=>++count<=2?{error:{status:503}}:user('new'));
 assert.equal(await task.run(),'retry');assert.deepEqual(requests,[]);assert.equal(timers[0].ms,5000);
 assert.deepEqual(await task.online(),['file']);timers[0].cb();await Promise.resolve();
 assert.deepEqual(requests,['new']);
 for(const status of [401,403]){
  let read=0;const t=identityTask(async()=>{read++;return {status:0,error:{status}}});
  assert.equal(await t.task.run(),'stop');assert.equal(read,1);assert.equal(t.timers.length,0);
 }
});
test('post-read identity outage discards result, hidden page cancels retry, repeated outage is bounded',async()=>{
 let n=0;
 const {task,timers,requests}=identityTask(async()=>{if(++n===1)return user('old');throw new TypeError('offline')});
 assert.equal(await task.run(),'retry');assert.equal(await task.online(),'retry');
 assert.equal(await task.online(),'stop');assert.deepEqual(timers.map(x=>x.ms),[5000,30000]);assert.equal(task.online(),undefined);
 assert.deepEqual(requests,['old']);
 task.reset();assert.equal(await task.run(),'retry');task.hide();const before=n;timers.at(-1).cb();
 await Promise.resolve();assert.equal(n,before);
});
test('Yahoo anchor with empty tail or first missing bar is never marked as a fresh session',async()=>{
 const d='2026-12-28',next='2026-12-29',end='2026-12-30',clock=new Date(end+'T22:30Z');
 const get=(days,close)=>collect({now:clock,feeds:['yvix'],load:async(k,e,_,s)=>({
  url:dailyUrl(k,e,s),retrievedAt:clock.toISOString(),body:Buffer.from(JSON.stringify({chart:{error:null,result:[{
   meta:{symbol:'^VIX',instrumentType:'INDEX',dataGranularity:'1d',exchangeTimezoneName:'America/Chicago',priceHint:2},
   timestamp:days.map(d=>Date.parse(d+'T14:30Z')/1000),indicators:{quote:[{close}]}
  }]}}))
 })});
 const a=await get([d],[15.43]);assert.equal(a.audit[0].status,'source-through-prior-date');assert.ok(a.audit[0].tailPending);
 const b=await get([d,next,end],[15.43,null,16]);assert.deepEqual(b.documents,[]);assert.equal(b.audit[0].pending,next);
 assert.equal(b.audit[0].sourceThrough,d);
 const c=await get([d,next,end],[15.43,17,16]);assert.deepEqual(c.documents.map(r=>r.payload.asOf),[next,end]);
});
import {calendarEffect} from '../tools/phase15-b212-review.mjs';
test('a change of prior observation can reverse direction, no prices are borrowed from equity benchmarks',()=>{
 const rows=['2026-11-25','2026-11-26','2026-11-27'].map((date,i)=>({date,value:[10,12,11][i]}));
 const r=calendarEffect(rows,new Set([rows[0].date,rows[2].date]));
 assert.equal(r.opposite,1);assert.equal(r.affected[0].nativeMove,-1);assert.equal(r.affected[0].commonSessionMove,1);
 assert.throws(()=>calendarEffect([...rows,rows[2]],new Set()));
});
