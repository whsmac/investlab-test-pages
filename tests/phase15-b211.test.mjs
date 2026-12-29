import test from 'node:test';
import assert from 'node:assert/strict';
import {readReleases} from '../src/market/phase15-account-history.mjs';
const date='2026-12-29',base='2026-12-28';
const chart=(dates=[base,date],close=[15.430000305175781,17.11])=>({chart:{error:null,result:[{
 meta:{symbol:'^VIX',instrumentType:'INDEX',dataGranularity:'1d',exchangeTimezoneName:'America/Chicago',priceHint:2},
 timestamp:dates.map(d=>Date.parse(d+'T14:30Z')/1000),indicators:{quote:[{close}],adjclose:[{adjclose:[999,999]}]}}]}});
const bytes=x=>Buffer.from(JSON.stringify(x));
import {collect} from '../scripts/phase15-account-collect.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {readAccountBundle} from '../src/market/phase15-account-restore.mjs';
const auth=id=>({getUser:async()=>({data:{user:{id}}})});
function db(docs=[],failed=new Set()){
 const calls=[];
 return {auth:auth('owner'),calls,from(){return {
  select(){return this},eq(){return this},order(){return this},like(_,p){this.p=p.slice(0,-1);return this},
  range(){
   calls.push(this.p);
   if(failed.has(this.p))return {error:{status:503}};
   const data=docs.filter(d=>d.document_key.startsWith(this.p)).map(d=>({...d,user_id:'owner',module:'research_reference',revision:1}));
   return {count:data.length,data};
  }
 }}};
}
import {loadPhase15,phaseOneEvidence} from '../src/market/phase15-model.mjs';
import {validateMarketBenchmarkReport} from '../src/market/market-index-validation.mjs';
import {yahooDisplay} from '../src/market/phase15-yahoo-vix.mjs';
const now=new Date('2026-12-30T22:30Z'),last='2026-12-30';
function paired(){
 const dates=Array.from({length:30},(_,i)=>'2026-12-'+String(i+1).padStart(2,'0'))
  .filter(d=>![0,6].includes(new Date(d).getDay())&&d!=='2026-12-25');
 const observations=['SPX','NDX'].flatMap(ticker=>dates.map(date=>({date,ticker,
  source_symbol:ticker==='SPX'?'^GSPC':'^NDX',unit:'index_points',currency:'USD',price_basis:'index_close',close:'5000'})));
 return {mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,row_count:observations.length,observations};
}
const get=(benchmarks,seen,load)=>collect({feeds:['yvix'],now,benchmarks,seen,load});
const load=async(k,end,_,start)=>({url:dailyUrl(k,end,start),retrievedAt:now.toISOString(),
 body:bytes(chart([base,end],[15.43,end===last?18:17]))});
test('fresh common phase-one sessions reveal an omitted Yahoo close, no synthesis or repeat',async()=>{
 const benchmarks=paired();
 const a=await get(null,[],load);
 assert.deepEqual(a.documents.map(d=>d.payload.asOf),[last]);
 const b=await get(benchmarks,a.documents,load);
 assert.equal(b.audit[0].backfill,true);assert.equal(b.audit[0].sessionCheck,'phase1-dates');
 assert.deepEqual(b.documents.map(d=>[d.payload.asOf,d.payload.value]),[[date,17]]);
 const all=[...a.documents,...b.documents];
 let calls=0;
 const c=await get(benchmarks,all,()=>{calls++});
 assert.equal(calls,0);assert.equal(c.documents.length,0);
 const state=await loadPhase15({origin:'http://127.0.0.1:8765/market-trends.html',today:now,
  loadIndices:async()=>({series:validateMarketBenchmarkReport(benchmarks,{today:now})}),
  loadFx:async()=>null,loadTrends:async()=>null,loadFomc:async()=>null});
 assert.equal(phaseOneEvidence(state).length,2);
 const display=async docs=>yahooDisplay({id:'vix'},await readReleases(db(docs),()=>true,{now:+now}),+now,state);
 const partial=await display(a.documents);
 assert.equal(partial.status,'부분 자료');assert.deepEqual(partial.rows.map(r=>r.date),[last]);
 assert.deepEqual((await display(all)).rows.map(r=>r.value),[14.82,15.43,17,18]);
});
test('unpaired, malformed and explicitly reused evidence do not request a historical range',async()=>{
 const a=await get(null,[],load),benchmarks=paired();let calls=0;
 const stop=()=>{calls++};
 benchmarks.observations=benchmarks.observations.filter(r=>r.date!==date||r.ticker==='SPX');benchmarks.row_count--;
 assert.equal((await get(benchmarks,a.documents,stop)).audit[0].sessionCheck,'phase1-dates');
 benchmarks.observations[0].source_symbol='^VXN';
 assert.equal((await get(benchmarks,a.documents,stop)).audit[0].sessionCheck,'invalid-or-stale');
 await collect({now,feeds:['yvix'],benchmarks:paired(),reuse:['yvix'],load:stop});
 assert.equal(calls,0);
});
test('a missing unconfirmed session holds subsequent observations for retry',async()=>{
 const a=await get(paired(),[],load);
 assert.deepEqual(a.audit[0].commonEquityMissing,[date]);assert.deepEqual(a.documents,[]);
});
test('two interruptions resume only missing keys, never open unverified archive data',async()=>{
 const calls=[],faults=new Map([[13,2],[20,2]]);
 let extraReads=0;
 const client={auth:auth('owner'),from(){return {
  select(){return this},eq(){return this},in(_,keys){this.keys=keys;return this},limit(){
   const i=Number(this.keys[0].split('_').at(-1));calls.push(i);
   if(faults.get(i)){faults.set(i,faults.get(i)-1);return {error:{status:503}};}
   const data=this.keys.slice(0,i===10?3:10).map(document_key=>({document_key,user_id:'owner',
    module:'research_reference',revision:1,payload:{body:'AAAA'}}));
   return {data};
  }
 }}};
 const run=resume=>readAccountBundle(client,()=>true,{resume,extra:async()=>{extraReads++;return []}});
 const a=await run();assert.deepEqual(a.files,[]);assert.deepEqual(a.unavailable,['history']);
 const b=await run(a);assert.deepEqual(b.files,[]);assert.deepEqual(b.unavailable,['history']);
 client.auth=auth('other');await assert.rejects(run(b),/changed-account/);
 client.auth=auth('owner');await assert.rejects(run(b),/계정 이력 확인 실패/);
 assert.deepEqual(calls,[0,10,13,13,13,20,20,20]);assert.equal(extraReads,1);
});
test('retry a transient identity error once but never a denied session',async()=>{
 let calls=0;
 const check=status=>readAccountBundle({auth:{getUser:async()=>++calls===1?{error:{status}}:auth('owner').getUser()}},
  ()=>true,{history:async()=>[],extra:async()=>[]});
 assert.equal((await check(503)).ok,true);assert.equal(calls,3);
 calls=0;await assert.rejects(check(403));assert.equal(calls,1);
});
test('failed historical request does not prevent the next timely Yahoo release',async()=>{
 const a=await get(null,[],load);
 const later='2026-12-31',clock=new Date(later+'T22:30Z'),calls=[];
 const b=await collect({now:clock,seen:a.documents,feeds:['yvix'],benchmarks:paired(),load:async(k,e,_,s)=>{
  calls.push([s,e]);if(e===date)throw Error('unavailable');
  return {url:dailyUrl(k,e,s),retrievedAt:clock.toISOString(),body:bytes(chart([last,later],[18,19]))};
 }});
 assert.deepEqual(calls,[[base,date],[last,later]]);
 assert.deepEqual(b.documents.map(d=>d.payload.asOf),[later]);
 assert.equal(b.audit.find(r=>r.status==='retry').backfill,true);
});
import {readFileSync} from 'node:fs';
import {dependencies} from '../tools/phase15-b211-review.mjs';
import {reviewQueue} from '../tools/phase15-b210-review.mjs';
test('mismatches keep all linked checks, including missing tracker fields, in the original matrix',()=>{
 const {cells}=JSON.parse(readFileSync('docs/phase15-b192-live-acceptance-20261229.json','utf8'));
 const {tasks}=reviewQueue();
 const plan=dependencies(cells,tasks);
 assert.equal(plan.linkedCount,77);assert.equal(plan.affectedWithOtherChecks,21);
 assert.equal(plan.independentEvenIfAbsent.update,49);
 assert.ok(plan.rows.every(r=>r.additionalChecks.includes('storage')));
 assert.throws(()=>dependencies(cells,tasks.slice(1)));
 assert.throws(()=>dependencies([...cells.slice(1),cells[1]],tasks));
});
