// Reuse pinned observations only. No account, scheduler, web or acceptance mutation.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {review221} from './phase15-b221-review.mjs';
import {reviewQueue} from './phase15-b210-review.mjs';
import {collect,parseFeed} from '../scripts/phase15-account-collect.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {periodView,changeBetween} from '../src/market/phase15-model.mjs';
import {DAILY} from '../src/market/phase15-account-daily.mjs';
import {validateMarketBenchmarkReport} from '../src/market/market-index-validation.mjs';
import {supplierReports} from '../src/market/phase15-source-brief.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
const bytes=(dir,file)=>readFileSync(join(dir,file));
const json=(dir,file)=>JSON.parse(bytes(dir,file));
const now=new Date('2026-12-29T06:20:00.000Z'),day='2026-12-28',prior='2026-12-24';
const round=x=>Number(x.toFixed(4));
async function clocks(pub,fred,cache){
 const benchmarks=json(pub,'market-index-benchmarks.json');
 const pair=validateMarketBenchmarkReport(benchmarks,{today:now});
 const sources={},rows=new Map();
 for(const [symbol,id] of [['SPX','sp500'],['NDX','nasdaq100']]){
  const info=byId.get(id);
  sources[id]={source:'Yahoo Finance',symbol,generatedOn:benchmarks.generated_on,phase:1};
  assert.equal(info.kind,'price');
  rows.set(id,pair.get(symbol).map(r=>({date:r.date,value:r.close})));
 }
 for(const feed of ['djia','comp','sox']){
  const {id}=DAILY[feed];
  rows.set(id,(await parseFeed(feed,bytes(fred,feed),day)).rows);
  sources[id]=json(fred,feed+'.meta');
 }
 const periods=[];
 for(const p of ['1w','1m']){
  let starts;
  const moves=[];
  for(const [id,series] of rows){
   const def=byId.get(id);
   const [old,latest]=[prior,day].map(end=>periodView(def,series.filter(r=>r.date<=end),p));
   assert.deepEqual([old.latest.date,latest.latest.date],[prior,day]);
   const dates=[old.baseline,latest.baseline];
   assert.ok(dates.every(Boolean));
   if(starts)assert.deepEqual(starts,dates);else starts=dates;
   // Diagnostic decomposition of a rolling percent change. Neither cross
   // combination is an additional observation or a selectable interval.
   const fixed=changeBetween('price',old.points[0].value,latest.latest.value).value;
   const a=old.change.value,b=latest.change.value;
   moves.push({id,oldPct:round(a),latestPct:round(b),endEffectPp:round(fixed-a),
    startEffectPp:round(b-fixed),largerStartEffect:Math.abs(b-fixed)>Math.abs(fixed-a),
    oppositeWithFixedStart:fixed*b<0});
  }
  periods.push({period:p,starts,moves});
 }
 const file='trader',source=json(cache,file+'.meta'),body=bytes(cache,file);
 const trial=await collect({now,feeds:[file],benchmarks,load:async()=>({...source,body})});
 const report=trial.audit.find(r=>r.feed===file);
 assert.equal(report.status,'peer-gap-retry');assert.equal(trial.documents.length,0);
 const expected=rows.get('nasdaq').filter(r=>r.date>report.latest).map(r=>r.date);
 assert.deepEqual([expected.length,expected[0],expected.at(-1)],[report.peerGap,report.firstMissing,report.lastMissing]);
 const closes=rows.get('nasdaq').filter(r=>r.date>=report.latest);
 const change=round(changeBetween('price',closes[0].value,closes.at(-1).value).value);
 return {kind:'보관 종가 기반 계산 · 전판과 후속판 기간 시작일 영향 분리',ends:[prior,day],sources,periods,
  trader:{source,through:report.latest,missingInSavedFile:expected,filledFromSibling:0,
   fredCompositeMoveAcrossGapPct:change,status:report.status,actualTrackerBasis:null}};
}
export async function review222(pub,fred,cache,archive){
 const b=await review221(pub,fred,cache,archive);
 assert.deepEqual(b,json('docs','phase15-b221-review-20261229.json'));
 const {indicators,slots,decisions,criteria,needsBoth,sameEditionDisplay,accepted,yahoo}=b;
 const {tasks}=reviewQueue();
 const checks=b.checks.map(({key,next,accountRoutes})=>{
  const matches=tasks.filter(t=>key===t.item+'@'+t.criterion);
  assert.equal(matches.length,1);
  const [{batch,cause,verify,next:step}]=matches;
  assert.equal(step,next);
  return {key,batch,cause,verify,next,accountRoutes};
 });
 assert.equal(new Set(checks.map(x=>x.key)).size,26);
 const stock=supplierReports.filter(r=>/13092\.html$|RP260429UK$/.test(r.url));
 const stored=json(archive,'TrendForce_enterprise_SSD_postquarter_20261229.json').rows[0];
 assert.equal(stock.length,2);assert.equal(stock[0].url,stored.url);
 assert.equal(stock[0].date,stored.publishedOn);assert.deepEqual(quantitySeries(supplierReports),[]);
 return {batch:'B222',asOf:b.asOf,offline:true,liveAccountReads:0,writes:0,trackerCompared:false,
  indicators,slots,accepted,decisions,criteria,needsBoth,sameEditionDisplay,yahoo,diagnostic:await clocks(pub,fred,cache),
  stock,quantity:null,forecastMargin:null,cdxIndexClose:null,checks};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await review222(...process.argv.slice(2)),null,2));
