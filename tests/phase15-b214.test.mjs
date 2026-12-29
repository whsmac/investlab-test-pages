// Synthetic responses and account doubles only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,indexWindows,privateSql} from '../scripts/phase15-account-collect.mjs';
import {collectChips,CHIP_INDEX} from '../scripts/phase15-chip-intake.mjs';
import {DAILY,dailyUrl,validRecord} from '../src/market/phase15-account-daily.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
import {supplierReports} from '../src/market/phase15-source-brief.mjs';
import {loadPhase15} from '../src/market/phase15-model.mjs';
import {validateMarketBenchmarkReport} from '../src/market/market-index-validation.mjs';
import {overviewModel} from '../src/market/phase15-overview-model.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
const day=d=>'2026-12-'+String(d).padStart(2,'0'),base=day(28),gap=day(29),last=day(30);
const days=Array.from({length:31},(_,i)=>day(i+1)).filter(d=>![0,6].includes(new Date(d).getDay())&&d!==day(25));
function calendar(n=31){
 const observations=['SPX','NDX'].flatMap(ticker=>days.filter(d=>d<=day(n)).map(date=>({date,ticker,
  source_symbol:ticker==='SPX'?'^GSPC':'^NDX',unit:'index_points',currency:'USD',price_basis:'index_close',close:'5000'})));
 return {mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,row_count:observations.length,observations};
}
async function restore(documents,now){
 const client={auth:{getUser:async()=>({data:{user:{id:'fixture'}}})},from(){return {
  select(){return this},eq(){return this},order(){return this},like(_,p){this.prefix=p.slice(0,-1);return this},
  range(){const data=documents.filter(d=>d.document_key.startsWith(this.prefix)).map(d=>({...d,module:'research_reference',user_id:'fixture',revision:1}));return {count:data.length,data};}
 }}};
 return readReleases(client,()=>true,{now:+now,onInvalid:()=>assert.fail('invalid')});
}
const clock=n=>new Date(day(n)+'T22:30Z');
const anchors={comp:25187.15,sox:9743.25,djia:50481.92};
async function run({n=30,feeds=['comp'],seen=[],skip=[],alter,benchmarks=calendar(n),reuse=[]}={}){
 const now=clock(n),calls=[];
 const result=await collect({now,feeds,seen,benchmarks,reuse,load:async(k,end,_,start)=>{
  calls.push([k,start,end]);
  const lines=days.filter(d=>d>=start&&d<=end&&!skip.includes(d)).map(d=>d+','+
   (alter?.(d,k)??(d===DAILY[k].through?anchors[k]:100+Number(d.slice(-2)))));
  return {url:dailyUrl(k,end,start),retrievedAt:now.toISOString(),body:Buffer.from(['observation_date,'+DAILY[k].symbol,...lines].join('\n'))};
 }});
 return {...result,calls};
}
test('three FRED indices keep separate anchors, daily requests skip a completed period',async()=>{
 const feeds=['comp','sox','djia'];
 const {documents,calls}=await run({feeds});
 assert.equal(documents.length,8);
 assert.deepEqual(calls,feeds.map(k=>[k,DAILY[k].through,last]));
 assert.deepEqual((await run({feeds,seen:documents})).calls,[]);
 const next=await run({n:31,feeds,seen:documents,reuse:['sox']});
 assert.equal(next.documents.length,2);assert.deepEqual(next.calls,[['comp',last,day(31)],['djia',last,day(31)]]);
 assert.match(privateSql(next.documents).append,/on conflict do nothing/);
 assert.equal((await restore(next.documents,clock(31))).length,2);
});
test('omitted day pauses returns until recovered, without substituting phase one prices',async()=>{
 const now=clock(30),state=await loadPhase15({origin:'http://127.0.0.1:8765/market-trends.html',today:now,
  loadIndices:async()=>({series:validateMarketBenchmarkReport(calendar(30),{today:now})}),
  loadFx:async()=>null,loadTrends:async()=>null,loadFomc:async()=>null});
 const show=async docs=>overviewModel({...byId.get('nasdaq'),rows:[]},'1d',
  [{key:'fred-nasdaq',proof:'exact-receipt',rows:[{date:day(24),value:anchors.comp}]}],await restore(docs,now),state).view;
 const first=await run({skip:[gap]});
 assert.equal(first.audit[0].firstMissing,gap);assert.equal((await show(first.documents)).change,null);
 const back=await run({seen:first.documents});
 assert.deepEqual(back.calls,[['comp',base,gap]]);assert.equal(back.audit[0].backfill,true);
 assert.deepEqual(back.documents.map(d=>d.payload.asOf),[gap]);
 const view=await show([...first.documents,...back.documents]);
 assert.notEqual(view.change,null);assert.deepEqual(view.points.map(p=>p.value),[129,130]);
});
test('a catch-up failure does not discard the current tail or replace a missing anchor',async()=>{
 const {documents}=await run({skip:[gap]});
 const next=await run({n:31,seen:documents,skip:[base]});
 assert.ok(next.audit.some(r=>r.status==='retry'&&r.reason==='index-anchor'));
 assert.deepEqual(next.documents.map(r=>r.payload.asOf),[day(31)]);
 assert.deepEqual((await run({n:31,seen:[...documents,...next.documents]})).calls,[['comp',base,gap]]);
});
test('anchor correction retained separately, a date with no release remains pending',async()=>{
 const a=await run(),b=await run({n:31,seen:a.documents,alter:d=>d===last?99:undefined,skip:[day(31)]});
 assert.equal(b.audit[0].conflicts,1);assert.equal(b.audit[0].tailPending,true);
 const rows=await restore([...a.documents,...b.documents],clock(31));
 assert.deepEqual(rows.filter(r=>r.asOf===last).map(r=>r.state),['revision','revision']);
});
test('historical receipt URLs remain valid, a forged window is rejected',async()=>{
 const {documents:[{document_key:key,payload:p}]}=await run();
 const old={...p,url:dailyUrl('comp',last)};delete old.start;
 assert.equal(validRecord(key,old),true);
 for(const start of [null,'2026-11-01',day(27),day(29),'bad'])assert.equal(validRecord(key,{...p,start}),false);
 assert.equal(validRecord(key,{...p,url:old.url}),false);
 const {windows}=indexWindows('comp','2027-01-03',new Set(['p15obs_comp_20261231_'+'a'.repeat(24)]),new Set());
 assert.equal(windows.get('2027-01-01'),day(31));
});
const url='https://www.trendforce.com/presscenter/news/20270412-20000.html',now=new Date('2027-04-12T22:30Z');
const row=(q,size)=>'<tr><td>'+q+'</td><td>Enterprise SSD</td><td>'+size+'</td><td>PB</td><td>Reported</td></tr>';
const stock='<table><caption>TrendForce: Global supplier quarter-end inventory</caption>'+
 '<tr><th>Quarter</th><th>Product</th><th>Inventory</th><th>Unit</th><th>Basis</th></tr>'+row('4Q26','1,230')+row('1Q27','900 to 960')+'</table>';
function intake(table,seen=[]){
 return collectChips({now,reuse:['contracts','hbm'],seen,load:async page=>{
  const html=page===CHIP_INDEX?'<a class="title-link" href="/presscenter/news/20270412-20000.html"><strong>SSD inventories</strong></a>':
   '<link rel="canonical" href="'+url+'">"datePublished":"2027-04-12T12:30:00+08:00"<article>'+table+'</article>';
  return {url:page,retrievedAt:now.toISOString(),body:Buffer.from(html)};
 }});
}
test('explicit supplier counts in one HTML table survive intake and restoration only once',async()=>{
 const {documents}=await intake(stock);
 assert.equal(documents.length,2);assert.equal((await intake(stock,documents)).documents.length,0);
 const [series]=quantitySeries(await restore(documents,now));
 assert.deepEqual(series.rows.slice(-2).map(r=>[r.lo,r.hi]),[[1230,1230],[900,960]]);
 assert.equal(series.unit,'PB');assert.equal(series.kind,'보고');
 assert.deepEqual(quantitySeries(supplierReports),[]);
});
test('buyer inventories, projections, coverage and ambiguous merged cells require review',async()=>{
 for(const [a,b] of [['supplier','buyer'],['Reported','Projected'],['PB','weeks'],['<td>','<td rowspan="2">'],['Unit','Price']]){
  const r=await intake(stock.replaceAll(a,b));
  assert.equal(r.documents.length,0);assert.ok(r.audit.some(x=>x.status==='scope-review'));
 }
});
test('an invalid benchmark does not advance a cursor and keeps the original FRED route',async()=>{
 const {documents,audit}=await collect({now:clock(30),feeds:['djia'],benchmarks:{},load:async(k,e,_,s)=>{
  assert.equal(s,undefined);
  return {url:dailyUrl(k,e,s),retrievedAt:clock(30).toISOString(),body:Buffer.from('observation_date,DJIA\n2026-12-28,50481.92\n2026-12-29,50120.14\n')};
 }});
 assert.equal(audit[0].status,'checked');assert.equal(documents.length,1);
 assert.match(documents[0].payload.url,/cosd=2026-11-01/);
});
test('the New York 16:00 equity cutoff cannot cause a 16:30 Yahoo VIX fetch',async()=>{
 const now=new Date('2026-12-29T21:30Z'),calls=[];
 const {audit}=await collect({now,feeds:['djia','yvix'],benchmarks:calendar(29),load:async(k,e,_,s)=>{
  calls.push(k);return {url:dailyUrl(k,e,s),retrievedAt:now.toISOString(),body:Buffer.from('observation_date,DJIA\n2026-12-28,50481.92\n')};
 }});
 assert.deepEqual(calls,['djia']);assert.equal(audit.find(r=>r.feed==='yvix').status,'covered-or-preclose');
 assert.equal(audit.find(r=>r.feed==='djia').firstMissing,gap);
});
test('conflicting table rows hold only the affected quarter, and neither source nor unit is guessed',async()=>{
 const conflict=stock.replace('</table>',row('1Q27','2,000')+'</table>');
 const {documents,audit}=await intake(conflict);
 assert.deepEqual(documents.map(d=>d.payload.quarter),['2026-Q4']);
 assert.ok(audit.some(r=>r.status==='revision-review'));
 assert.equal((await intake(stock.replace('TrendForce: ','Other: '))).documents.length,0);
 assert.equal((await intake(stock.replaceAll('PB','Pb'))).documents[0].payload.unit,'Pb');
});
