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
import {createRestoreTask} from '../src/market/phase15-account-restore.mjs';
import {HistoryTransportError} from '../src/market/phase15-account-history.mjs';
import {collectChips,CHIP_INDEX} from '../scripts/phase15-chip-intake.mjs';
import {privateSql,parseFeed} from '../scripts/phase15-account-collect.mjs';
import {validRecord} from '../src/market/phase15-account-daily.mjs';
import {quantitySeries,quantityReport} from '../src/market/phase15-inventory-quantity.mjs';
import {movingWindow,componentAudit} from '../scripts/phase15-source-timing.mjs';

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
const issue='https://www.trendforce.com/presscenter/news/20270108-30000.html';
const report='TrendForce reports that global enterprise SSD suppliers held 6.3 million units in inventory at the end of 4Q26.';
const estimate='TrendForce estimates that global server DRAM suppliers had 30–42 PB in stock at the end of 3Q26.';
const now=new Date('2027-01-07T22:30:00Z');
async function intake(lines,{seen=[],calls=[],reuse=['hbm']}={}){
 return collectChips({now,reuse,seen,load:async url=>{
  calls.push(url);
  const page=url===CHIP_INDEX?'<a class="title-link" href="/presscenter/news/20270108-30000.html"><strong>Server DRAM outlook</strong></a>':
   '<link rel="canonical" href="'+issue+'">"datePublished":"2027-01-08T05:30:00+08:00"<article>'+lines.map(l=>'<p>'+l+'</p>').join('')+'</article>';
  return {url,body:Buffer.from(page),retrievedAt:now.toISOString()};
 }});
}
test('Reuse the same dated TrendForce article for price and stock, without mixing scope, kind or units',async()=>{
 const calls=[],lines=[report,estimate,report,estimate.replace('3Q26','4Q26'),estimate.replace('PB','Pb'),'Server DRAM contract prices rose by 1–4% quarter-over-quarter in 4Q26.'];
 const {documents}=await intake(lines,{calls});
 assert.deepEqual(calls,[CHIP_INDEX,issue]);assert.equal(documents.length,5);
 assert.match(privateSql(documents).append,/on conflict do nothing/);
 assert.equal((await intake(lines,{seen:documents})).documents.length,0);
 await collect({now,feeds:[],seen:documents,load:()=>assert.fail()});
 const rows=await readReleases(db(documents),()=>true,{now:+now});
 assert.equal(rows.length,5);assert.equal(quantitySeries(rows).length,1);
 const [group]=quantitySeries(rows);assert.equal(group.unit,'PB');assert.equal(group.kind,'추정');
 assert.match(group.name,/TrendForce/);
 const p=rows.find(r=>r.unit==='백만 개');
 assert.equal(p.low,6.3);assert.equal(quantityReport(p).source,'TrendForce');assert.equal(p.asOf,null);
 const d=documents.find(r=>r.payload.unit==='백만 개');
 for(const patch of [{source:'VLSI Korea'},{published:'2027-01-09'},{url:'https://example.org'},{unit:'주'},{population:'client'}]){
  const fake={...d,payload:{...p,...patch}};
  assert.throws(()=>privateSql([fake]));assert.deepEqual(await readReleases(db([fake]),()=>true,{now:+now}),[]);
 }
});
test('Withhold contradictory, before-quarter-end and non-supplier quantities, no promotion of comments or targets',async()=>{
 const changed=report.replace('6.3','7');
 const a=await intake([changed,report,changed]);assert.equal(a.documents.length,0);
 assert.ok(a.audit.some(x=>x.status==='revision-review'));
 assert.equal((await intake([changed],{seen:(await intake([report])).documents})).documents.length,0);
 assert.equal((await intake([report],{reuse:['inventory','hbm']})).documents.length,0);
 const lines=[report.replace('held','targeted'),report.replace('4Q26','1Q27'),report.replace('suppliers','buyers'),report.replace('million units','weeks'),
  report.replace('in inventory','in shipments'),report.replace('global','US'),'<script>'+estimate+'</script>','<!--'+estimate+'-->'];
 const b=await intake(lines);assert.equal(b.documents.length,0);assert.ok(b.audit.some(x=>x.status==='scope-review'));
});
test('Retry failed account prefix only, preserve previous verified rows and cancel on owner mismatch',async()=>{
 const {documents}=await intake([report]);
 const failed=new Set(['p15obs']),c=db(documents,failed);
 let files=0;
 const opts={history:async()=>{files++;return ['archive']},extra:(c,ok,o)=>readReleases(c,ok,{...o,now:+now})};
 const a=await readAccountBundle(c,()=>true,opts);
 assert.equal(a.rows.length,1);assert.deepEqual(a.unavailable,['p15obs']);
 failed.clear();c.calls.length=0;
 const b=await readAccountBundle(c,()=>true,{...opts,resume:a});
 assert.equal(files,1);assert.equal(b.files,undefined);assert.deepEqual(b.rows,a.rows);assert.deepEqual(c.calls,['p15obs']);
 await assert.rejects(readAccountBundle(c,()=>true,{...opts,resume:{...a}}),/changed-account/);
 c.auth=auth('other');await assert.rejects(readAccountBundle(c,()=>true,{...opts,resume:a}),/changed-account/);
});
test('Bounded automatic retry covers outage and online recovery, cancellation prevents stale restores',async()=>{
 const timers=[],c=db();
 let calls=0;
 const history=async()=>{calls++;if(calls<3)throw new HistoryTransportError();return ['archive']};
 const task=createRestoreTask(async(current,resume,defer)=>{
  const result=await readAccountBundle(c,current,{history,resume});
  return {ok:defer(result),result};
 },{set:(f,t)=>{timers.push([f,t]);return timers.length},unset:()=>{}});
 assert.equal((await task.run()).ok,true);assert.equal(timers[0][1],5000);
 const count=c.calls.length;
 assert.equal((await task.online()).ok,true);assert.equal(timers[1][1],30000);
 timers[0][0]();assert.equal(calls,2);
 timers[1][0]();const b=await task.run();
 assert.equal(b.ok,false);assert.deepEqual(b.result.files,['archive']);assert.equal(c.calls.length,count);
 calls=0;await task.run();task.hide();timers.at(-1)[0]();await Promise.resolve();assert.equal(calls,1);
 for(const mode of ['manual','clear','reset']){task.reset();calls=0;await task.run();task[mode]();timers.at(-1)[0]();await Promise.resolve();assert.equal(calls,1);}
});
test('Two delayed recovery attempts at most even with repeated online events',async()=>{
 const c=db([],new Set(['p15week']));let attempts=0;
 const t=createRestoreTask(async(current,resume,defer)=>{
  attempts++;return defer(await readAccountBundle(c,current,{resume,history:async()=>[]}));
 },{set:()=>1,unset:()=>{}});
 assert.ok(await t.run());assert.ok(await t.online());assert.equal(await t.online(),false);
 assert.equal(t.online(),undefined);assert.equal(attempts,3);
});
test('Yahoo missing close retains only completed prefix and resumes from stored anchor. No weekend-only query',async()=>{
 const d='2026-12-30',z='2026-12-31',clock=new Date(z+'T22:30Z');
 const get=(days,values,seen=[])=>collect({now:clock,feeds:['yvix'],seen,load:async(k,e,_,s)=>({
  url:dailyUrl(k,e,s),retrievedAt:clock.toISOString(),body:bytes(chart(days,values))
 })});
 const a=await get([base,date,d,z],[15.43,17,null,18]);
 assert.equal(a.audit[0].pending,d);assert.equal(a.audit[0].status,'incomplete-retry');
 assert.deepEqual(a.documents.map(p=>p.payload.asOf),[date]);
 const b=await get([date,d,z],[17,16,18],a.documents);
 assert.deepEqual(b.documents.map(p=>p.payload.asOf),[d,z]);assert.equal(b.audit[0].start,date);
 await assert.rejects(parseFeed('yvix',bytes(chart([base,date,d],[15.43,17,null])),d));
 assert.equal((await get([base,date,d],[15.43,17,0])).documents.length,0);
 const k='p15obs_yvix_20270108_'+'a'.repeat(24);
 const end=await collect({now:new Date('2027-01-10T22:30Z'),feeds:['yvix'],seen:[k],load:()=>assert.fail()});
 assert.equal(end.audit[0].status,'covered-or-preclose');
});
test('VIXCLS checks fetch only the required range and preserve historical receipt compatibility',async()=>{
 const now=new Date(date+'T22:30Z');
 const {documents:[d]}=await collect({now,feeds:['vix'],load:async(k,end)=>({url:dailyUrl(k,end),retrievedAt:now.toISOString(),
  body:Buffer.from(k==='vix'?'DATE,OPEN,HIGH,LOW,CLOSE\n12/29/2026,14,17,12,15':'observation_date,VIXCLS\n2026-12-29,15')})});
 const {document_key:key,payload:p}=d;assert.equal(p.state,'matched');
 assert.match(p.compareUrl,/cosd=2026-12-08&coed=2026-12-29/);
 assert.equal(validRecord(key,{...p,compareUrl:dailyUrl('vixfred',base)}),true);
 assert.equal(validRecord(key,{...p,compareUrl:p.compareUrl.replace('12-08','12-16')}),false);
});
test('Decompose peer session and level differences. Duplicate conflicts cannot enter the window',()=>{
 const a='2026-12-24',dates=[a,base,date,date],s={dates,values:[2,5,10,10]},avg={dates,values:[1,3.5,7.5,7.5]};
 const b=movingWindow(s,avg,2,date,[{date:a,value:2},{date:base,value:4},{date,value:10}]);
 const gap=movingWindow({dates:[a,date],values:[2,10]},avg,2,date,[{date:a,value:2},{date:base,value:4},{date,value:10}]);
 assert.deepEqual(gap.peer.nativeOnly,[base]);assert.deepEqual(gap.peer.providerOnly,[a]);
 assert.equal(gap.peer.sameDatesMean,6);assert.equal(gap.peer.nativeMean,7);assert.equal(gap.different,1);
 assert.equal(b.matched,2);assert.equal(b.peer.nativeMean,7);assert.equal(b.providerMean,7.5);assert.deepEqual(b.peer.differingDates,[base]);
 assert.throws(()=>movingWindow({...s,values:[2,5,10,11]},avg,2,date));
 assert.equal(componentAudit('{}',date,[]).vix.status,'window-review');
});
import {reviewQueue,indexQuoteCheck} from '../tools/phase15-b210-review.mjs';
import {stamp} from '../tools/phase15-b208-review.mjs';
test('Separate closing time, observable price, settlement and theoretical values even when printed levels match',()=>{
 const valuation='2026-12-24',zone='America/New_York';
 const a={family:'CDX.NA.HY',series:47,version:2,red:'2I65BRAK0',indexFactor:.99,currency:'USD',valuation,
  maturity:'2031-12-20',tenor:'5Y',source:'fixture',field:'index-close',unit:'price',side:'mid',zone,instant:stamp(valuation,zone),value:100,
  pricing:'observed',snapshot:'end-of-day'};
 assert.equal(indexQuoteCheck(a,a).equal,true);
 for(const patch of [{pricing:'theoretical'},{pricing:undefined},{snapshot:'intraday'},{field:'settlement'},{indexFactor:null},{currency:null}]){
  const b={...a,...patch};assert.equal(indexQuoteCheck(b,b).equal,null);
 }
});
test('B210 queue maps all 26 failed coordinates to their original causes under six review batches',()=>{
 const {decisions,tasks,counts}=reviewQueue();
 assert.deepEqual(decisions,{pass:75,blocked:253,fail:26});assert.equal(tasks.length,26);
 assert.equal(new Set(tasks.map(t=>t.item+'/'+t.criterion)).size,26);
 assert.equal(tasks.filter(t=>t.next.startsWith('tracker')).length,24);
 assert.equal(counts.weeklyBasis,2);assert.equal(tasks.at(-1).criterion,'interpretation');
});
