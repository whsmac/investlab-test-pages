import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectAnnual,privateSql} from '../scripts/phase15-account-collect.mjs';
import {earningsIndex,preview2027,previewLinks,parsePreview,previewText} from '../src/market/phase15-annual-preview.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {readAccountBundle} from '../src/market/phase15-account-restore.mjs';
import {adaptPhase1} from '../src/market/phase15-model.mjs';
import {sentimentStatus} from '../scripts/phase15-source-timing.mjs';
import {boundaries} from '../tools/phase15-b207-review.mjs';
const now=new Date('2027-12-18T03:00:00Z');
// Synthetic fixtures only. Use three different numbers so a field swap is detectable.
const url='https://insight.factset.com/sp-500-cy-2028-earnings-preview-test';
const page=(u=url)=>'<link rel="canonical" href="'+u+'"><h1>S&amp;P 500 CY 2028 Earnings Preview</h1>'+
 '<p>Written by <a>John Butters</a> | Dec 17, 2027</p>'+
 '<p>The estimated (year-over-year) earnings growth rate for CY 2028 is 11%.</p>'+
 '<p>In terms of revenues, the estimated (year-over-year) revenue growth rate for CY 2028 is 8.2%.</p>'+
 '<p>The estimated net profit margin for the S&amp;P 500 for 2028 is 9.5%.</p>';
const intake=async (opts={},urls=[url])=>{
 const requests=[];
 const result=await collectAnnual({now,load:async u=>{
  requests.push(u);
  const html=u===earningsIndex?'Earnings'+[preview2027.url,...urls].map(link=>'<a href="'+link+'"></a>').join(''):page(u);
  return {url:u,body:Buffer.from(html),retrievedAt:now.toISOString()};
 },...opts});
 return {...result,requests};
};
function mock(range){
 return {auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(){return {select(){return this},eq(){return this},order(){return this},
  like(_,p){this.p=p;return this},lt(_,k){this.before=k;return this},range(){return range(this.p,this.before)}}}};
}
const attach=d=>({...d,module:'research_reference',user_id:'owner',revision:1});
test('annual estimates retain earnings, revenue and net margin as separate fields',()=>{
 const r=parsePreview(url,page());
 assert.deepEqual([r.target,r.published,r.asOf,r.earningsGrowth,r.revenueGrowth,r.netMargin],['CY2028','2027-12-17',null,11,8.2,9.5]);
 assert.match(previewText(r),/이익 성장률 11% · 매출 성장률 8.2% · 순이익률 9.5%/);
 for(const change of [page().replace('revenue growth','earnings growth'),page().replace('for 2028','for 2029'),
  page().replace('net profit','operating profit'),page().replace('Dec 17','Feb 31'),page().replaceAll('S&amp;P 500','Nasdaq-100'),page()+page()])
  assert.throws(()=>parsePreview(url,change));
});
test('known preview, foreign hosts, duplicate query variants and off-cycle discovery require no extra article reads',async()=>{
 assert.deepEqual(previewLinks('<a href="'+url+'?q=2"><a href="'+url+'"><a href="'+preview2027.url+'"><a href="'+url.replace('factset.com','example.org')+'">'),[url]);
 assert.equal((await intake({reuse:['annual']})).requests.length,0);
 assert.equal((await intake({now:new Date('2027-01-05T00:00:00Z')})).requests.length,0);
 const {documents,requests}=await intake();
 assert.deepEqual(requests,[earningsIndex,url]);assert.equal(documents.length,1);
 assert.deepEqual((await intake({seen:documents})).requests,[earningsIndex]);
 assert.deepEqual((await intake({},[url,url+'-second'])).documents,[]);
});
test('account restore accepts a verified preview, isolates wrong identities and refuses a different index',async()=>{
 const {documents:[doc]}=await intake();
 assert.match(privateSql([doc]).append,/on conflict do nothing/);
 const r=attach(doc);
 const c=mock(p=>p==='p15release%'?{data:[r],count:1}:{data:[],count:0});
 assert.deepEqual(await readReleases(c,()=>true,{now:+now}),[doc.payload]);
 for(const patch of [{earningsGrowth:1},{netMargin:10},{target:'CY2029'},{id:'nasdaq100_growth_margin'},{kind:'보고'},{asOf:'2027-12-17'}]){
  r.payload={...doc.payload,...patch};
  assert.throws(()=>privateSql([r]));
  assert.deepEqual(await readReleases(c,()=>true,{now:+now}),[]);
 }
});
test('lost continuation page discards the affected group including the first page, not the complete annual preview',async()=>{
 const {documents:[doc]}=await intake();
 const original=attach({...doc,payload:{...doc.payload,retrievedAt:now.toISOString()}});
 let retries=0;
 const c=mock((prefix,before)=>{
  if(prefix==='p15release%')return {data:[original],count:1};
  if(prefix==='p15obs%'){
   if(before){retries++;return {error:{status:503}}}
   return {data:[attach({document_key:'p15obs_dummy',payload:{}})],count:2};
  }
  return {count:0,data:[]};
 });
 const a=await readAccountBundle(c,()=>true,{history:async()=>['base'],extra:(cl,ok,params)=>readReleases(cl,ok,{...params,now:+now})});
 assert.deepEqual(a.rows,[doc.payload]);assert.equal(retries,2);assert.deepEqual(a.unavailable,['p15obs']);
 const failed=mock((p,before)=>p!=='p15release%'?{data:[],count:0}:before?{status:503,error:{}}:{data:[original],count:2});
 const skipped=[];
 assert.deepEqual(await readReleases(failed,()=>true,{now:+now,onUnavailable:p=>skipped.push(p)}),[]);
 assert.ok(skipped.includes('p15release'));
});
test('forbidden, wrong account, and count inconsistencies do not activate the intermittent outage fallback',async()=>{
 for(const result of [{error:{status:403}},{data:[{user_id:'else'}]},{data:[],count:1}]){
  let n=0;await assert.rejects(readReleases(mock(()=>result),()=>true,{onUnavailable:()=>n++}));assert.equal(n,0);
 }
});
test('undated close time on the generation day is held separately until a later report carries that session',()=>{
 const today=new Date('2026-12-30T01:00:00Z'),v=[{date:'2026-12-28',close:8},{date:'2026-12-29',close:12}];
 const series=new Map(['CL=F','GC=F','^TNX'].map(symbol=>[symbol,v]));
 const raw=adaptPhase1({trends:{generatedOn:'2026-12-29',series},today});
 assert.equal(raw.get('us10y').rows.length,2);assert.equal(v.length,2);
 for(const key of ['wti','gold']){
  assert.equal(raw.get(key).lastAsOf,'2026-12-28');assert.equal(raw.get(key).pendingSession.value,12);
  assert.equal(adaptPhase1({trends:{generatedOn:'2026-12-30',series},today}).get(key).rows.length,2);
 }
});
test('sentiment next-calendar-day label can precede the New York session in winter or summer',()=>{
 for(const month of ['01','07']){
  const day='2026-'+month+'-14',asOf='2026-'+month+'-15T01:00:00Z';
  const s=sentimentStatus(JSON.stringify({dates:[day,asOf.slice(0,10)],values:[50,50],asOf}),[{date:day,value:50}],asOf);
  assert.equal(s.newYorkDay,day);assert.ok(s.tailAhead&&s.latestAgrees&&!s.finalCloseConfirmed);
 }
});
test('the 26 discrepancies retain B192 coordinates and isolate H.4.1 source confirmation from screen checks',()=>{
 const d=JSON.parse(readFileSync('docs/phase15-b207-review-20261229.json'));
 assert.deepEqual(d.review,boundaries());
 assert.deepEqual(d.review.filter(r=>!r.requiresFreshTracker).map(r=>r.itemId),['bank_reserves','tga']);
 assert.deepEqual([d.summary.indicators,d.summary.sections,d.summary.slots,d.summary.needsTracker],[47,12,354,24]);
 assert.equal(d.formalResult,null);assert.equal(d.trackerCompared,false);
});
import {collect} from '../scripts/phase15-account-collect.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
const scan=(feed,seen,text,peer)=>collect({now,feeds:[feed],seen,load:async (key,end)=>{
 if(key==='vixfred'&&!peer)throw Error('unavailable');
 return {body:Buffer.from(key==='vixfred'?peer:text),url:dailyUrl(key,end),retrievedAt:now.toISOString()};
}});
test('same-day correction in an OAS observation flags both editions and never appends a replay',async()=>{
 const csv='observation_date,BAMLH0A0HYM2\n2026-12-28,';
 const a=await scan('hy',[],csv+'3.4'),b=await scan('hy',a.documents,csv+'3.5');
 assert.equal(b.audit[0].lastRevision,'2026-12-28');
 const docs=[...a.documents,...b.documents];
 const c=mock(p=>p==='p15obs%'?{data:docs.map(attach),count:2}:{data:[],count:0});
 const r=await readReleases(c,()=>true,{now:+now});
 assert.deepEqual(r.map(v=>v.state),['revision','revision']);
 const replay=await scan('hy',docs,csv+'3.5');
 assert.equal(replay.documents.length,0);assert.equal(replay.audit[0].conflicts,1);
});
test('later matching FRED confirmation is distinct from VIX price revision and cannot be downgraded on retry',async()=>{
 const cboe='DATE,OPEN,HIGH,LOW,CLOSE\n12/28/2026,10,14,9,';
 const fred='observation_date,VIXCLS\n2026-12-28,';
 const a=await scan('vix',[],cboe+'12'),b=await scan('vix',a.documents,cboe+'12',fred+'12');
 assert.equal(a.documents[0].payload.state,'single');assert.equal(b.documents[0].payload.state,'matched');
 assert.equal(b.audit.find(r=>r.feed==='vix').conflicts,0);
 const docs=[...a.documents,...b.documents];
 const replay=await scan('vix',docs,cboe+'12');
 assert.equal(replay.documents.length,0);assert.equal(replay.audit.find(r=>r.feed==='vix').conflicts,0);
 const revised=await scan('vix',docs,cboe+'13',fred+'13');
 assert.equal(revised.audit.find(r=>r.feed==='vix').lastRevision,'2026-12-28');
});
