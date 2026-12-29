import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceGate} from '../scripts/phase15-source-gate.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {readExactDocuments} from '../src/market/phase15-account-read.mjs';
import {collectCredit,creditBoundary} from '../scripts/phase15-credit-median.mjs';

const now=new Date('2026-12-29T22:30:00.000Z');
const row=document_key=>({user_id:'a',module:'research_reference',document_key});
function fake(fn){
 const calls=[];
 const q={from:t=>{assert.equal(t,'investlab_phase2_documents');return q;},
  select:(fields,opt)=>{assert.equal(opt.count,'exact');return q;},eq:()=>q,
  in:(_,keys)=>{calls.push(keys);return q;},limit:()=>fn(calls.at(-1),calls.length)};
 return {calls,read:(current=()=>true)=>readExactDocuments(q,'a',['a','b','c'],current)};
}
test('cap resumes only missing keys and stops at exact cardinality',async()=>{
 const f=fake((keys,i)=>({count:3-i,data:[row(keys.at(-1))]}));
 assert.deepEqual(await f.read(),[row('c'),row('b')]);
 assert.deepEqual(f.calls,[['a','b','c'],['a','b']]);
});
test('early return if absent, do not spin on a partial or shifting count',async()=>{
 const f=fake(()=>({count:0,data:[]}));assert.deepEqual(await f.read(),[]);assert.equal(f.calls.length,1);
 await assert.rejects(fake(()=>({count:2,data:[]})).read());
 await assert.rejects(fake(keys=>({count:2,data:[row(keys[0])]})).read());
});
test('discard partial results on stale account, foreign owner, duplicate and failed retry',async()=>{
 for(const data of [[{...row('a'),user_id:'b'}],[row('a'),row('a')],[row('d')]])
  await assert.rejects(fake(()=>({data,count:data.length})).read());
 let live=true;
 await assert.rejects(fake(()=>{live=false;return {count:1,data:[row('a')]};}).read(()=>live));
 const f=fake((keys,i)=>i===1?{count:3,data:[row('a')]}:{status:503,error:{}});
 await assert.rejects(f.read());assert.equal(f.calls.length,3);
});
test('scope exact Yahoo VIX daily URL independently of other symbols',()=>{
 const u=new URL(dailyUrl('yvix','2026-12-29'));
 const rule={origin:u.origin,path:u.pathname,match:'exact',query:{interval:'1d',includePrePost:'false'},
  decision:'eligible',termsUrl:'https://example.org/',definition:'fixture',reason:'fixture',
  automatedAccess:true,privateRetention:true,definitionVerified:true};
 const gate=(...rules)=>createSourceGate({schemaVersion:1,runDay:'2026-12-30',rules},{now});
 assert.equal(gate(rule).authorize(u.href),u.href);
 for(const bad of [u.href.replace('VIX','VXN'),u.href.replace('1d','1wk'),u.href+'&interval=1d'])
  assert.throws(()=>gate(rule).authorize(bad));
 for(const patch of [{origin:'https://example.org'},{path:u.pathname.replace('%5E','%255E')},{path:u.pathname.replace('VIX','VXN')}])
  assert.throws(()=>gate({...rule,...patch}));
 assert.throws(()=>gate(rule,{...rule,decision:'rights-hold'}).authorize(u.href),/rights-hold/);
});
const instant=s=>creditBoundary(new Date(s));
test('final cutoff follows New York with DST and weekend',()=>{
 assert.equal(instant('2026-12-29T12:34:59Z'),'2026-12-25');
 assert.equal(instant('2026-12-29T12:35:00Z'),'2026-12-28');
 assert.equal(instant('2026-07-07T11:35:00Z'),'2026-07-06');
 assert.equal(instant('2026-07-05T15:00:00Z'),'2026-07-02');
});
function sample(ig,hy){
 const idx={};
 for(const [family,bp,model] of [['CDX.NA.HY',hy,'price'],['CDX.NA.IG',ig,'field']]){
  const q={n:7,bp,price:101},exp='2031-12-20';
  idx[family]={n:10,levels:{[exp]:{...q,T:4.98}},'5y':{...q,model,exp}};
 }
 return {idx};
}
function source(through='2026-12-29',patch=()=>{}){
 const rows={_meta:{built:'2026-12-29T11:00:00',conventions:'Spread-Leg 1 price R=40% SOFR DTCC cap'},
  '2026-12-29':sample(61,364),'2026-12-28':sample(59,356.1),'2026-12-25':{idx:{}},'2026-12-24':sample(56,346)};
 patch(rows);
 const urls=[];
 return {urls,load:async url=>{
  urls.push(url);
  const body=Buffer.from(url.endsWith('.html')?'<b>Series through</b> '+through:JSON.stringify(rows));
  return {url,body,retrievedAt:now.toISOString()};
 }};
}
test('no repeat collection when already saved, reused or marker unavailable',async()=>{
 for(const through of ['2026-12-24','unknown','2026-12-30']){
  const s=source(through);assert.deepEqual((await collectCredit({now,...s})).facts,[]);assert.equal(s.urls.length,1);
 }
 const s=source();await collectCredit({now,...s,reuse:['cdx_ig','cdx_hy']});assert.equal(s.urls.length,0);
});
test('one shared snapshot, no holiday fill or intraday observations, no promotion to actual close',async()=>{
 const s=source(),{facts}=await collectCredit({now,...s});
 assert.equal(s.urls.length,2);assert.equal(facts.length,2);
 assert.deepEqual(facts.map(r=>r.kind),['보고','추정']);
 for(const r of facts){assert.equal(r.asOf,'2026-12-28');assert.equal(r.indexClose,null);assert.equal(r.version,null);}
 assert.deepEqual(facts[1].row,['2026-12-28','356.1']);
});
test('review one family on revision, model or maturity conflict while retaining the other',async()=>{
 for(const patch of [r=>r['2026-12-24']=sample(56,347),r=>r['2026-12-28'].idx['CDX.NA.HY']['5y'].model='field',
  r=>r['2026-12-28'].idx['CDX.NA.HY']['5y'].n=4,r=>r['2026-12-28'].idx['CDX.NA.HY']['5y'].exp='2031-12-22']){
  const {facts,audit}=await collectCredit({now,...source(undefined,patch)});
  assert.deepEqual(facts.map(r=>r.feed),['cdx_ig']);assert.equal(audit.at(-1).status,'definition-review');
 }
});
import {DAILY} from '../src/market/phase15-account-daily.mjs';
import {WEEKLY,weeklyUrl} from '../src/market/phase15-account-weekly.mjs';
import {reportUrls} from '../src/market/phase15-account-fsr.mjs';
import {rateUrls} from '../src/market/phase15-account-pairs.mjs';
import {gpuUrl} from '../src/market/phase15-account-gpu.mjs';
import {reportUrl,pressUrl} from '../src/market/phase15-account-inventory.mjs';
import {hbmReport} from '../src/market/phase15-hbm-freshness.mjs';
const tracker=()=>createSourceGate({schemaVersion:1,runDay:'2026-12-30',rules:[]},{now,tracker:true});
test('scheduled tracker mode uses registered definitions with no fabricated rights fields',()=>{
 const g=tracker(),d='2026-12-29';
 for(const url of [...Object.keys(DAILY).map(k=>dailyUrl(k,d)),dailyUrl('vixfred',d),
  ...Object.keys(WEEKLY).map(k=>weeklyUrl(k,d)),...reportUrls(d),...rateUrls(d),
  hbmReport(d),reportUrl(d),gpuUrl('2026-11'),pressUrl(1234567),'https://irates.today/credit.html',
  'https://irates.today/cds_series.json','https://www.trendforce.com/presscenter/news/20261229-12345.html'])
  assert.equal(g.authorize(url),url);
 assert.ok(g.report().every(e=>e.status==='tracker'));
});
test('tracker rejects extra series, ambiguous selectors and other hosts or intervals',()=>{
 const g=tracker(),y=dailyUrl('yvix','2026-12-29'),f=dailyUrl('hy','2026-12-29');
 for(const url of [y.replace('VIX','VXN'),y.replace('false','true'),y.replace('1d','5m'),f+'&id=DJIA',
  f.replace('BAMLH0A0HYM2','OTHER'),f.replace('fred.','notfred.'),'https://irates.today/other'])
  assert.throws(()=>g.authorize(url));
});
import {projectOfficialGap} from '../src/market/phase15-official-gap.mjs';
import {CURATED_APPROVAL,curatedEditions} from '../src/market/phase15-curated-report-policy.mjs';
import {createHash} from 'node:crypto';
test('private candidate restores through existing curated contracts without a fabricated rights date',async()=>{
 const {facts}=await collectCredit({now,...source()});
 for(const f of facts){
  const {followup:e,feed:id,asOf:d}=f,rows=[f.row],key='fixture',sha=createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  const receipt={id,key,curatedReport:true,recurring:false,series:e.series,variant:'primary',url:e.url,first:d,last:d,
   count:1,missing:0,publishedOn:null,sha,rowsSha:sha,collectedAt:f.retrievedAt,retrievedOn:e.sourceCheckedOn};
  const payload={format:'INVESTLAB_PHASE15_OFFICIAL_GAP_V1',approval:CURATED_APPROVAL,scope:'private-descriptive-only',
   itemId:id,seriesId:e.series,variant:'primary',sourceProvider:e.provider,sourceUrl:e.url,sourceOrigin:e.original,
   rightsUrl:e.rights,sourceNotice:e.notice,alternativeDefinition:e.alternativeDefinition,unit:'bp',frequency:'irregular',
   sourcePublishedOn:null,curatedReport:true,estimated:true,modelEligible:false,historicalPointInTimeEligible:false,
   publishedAt:null,verifiedAvailableAt:null,version:sha,normalizedRowsSha256:sha,sourceHashKind:'normalized-selected-rows',
   sourceSha256:sha,collectedAt:f.retrievedAt,retrievedOn:e.sourceCheckedOn,releaseId:d,supersedes:[],
   rowFields:['observationDate','rawValue'],rows,reportReviewMode:e.reviewMode,reportReviewBasis:e.reviewBasis,
   rightsCheckedOn:null,sourceCheckedOn:e.sourceCheckedOn,kind:e.kind,maturity:e.maturity,prints:e.prints};
  const restore=patch=>projectOfficialGap(id,[{...row(key),revision:1,payload:{...payload,...patch}}],
   {ownerId:'a',today:now,manifest:[receipt],curatedFollowups:[e]});
  assert.equal(e.rightsCheckedOn,null);
  assert.equal((await restore({})).rows[0].kind,e.kind);
  for(const patch of [{rightsCheckedOn:e.sourceCheckedOn},{maturity:'2031-12-22'},{prints:999},{sourceCheckedOn:null}])
   await assert.rejects(restore(patch));
  assert.throws(()=>curatedEditions(id,[{...e,original:'https://example.org/'}]));
 }
});
