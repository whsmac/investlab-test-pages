// Replays saved responses and verifies the historical ledger. No HTTP, SQL or live decisions.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {parseFeed,collect} from '../scripts/phase15-account-collect.mjs';
import {DAILY,dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {validateMarketBenchmarkReport} from '../src/market/market-index-validation.mjs';
import {reviewQueue} from './phase15-b210-review.mjs';
import {dependencies} from './phase15-b211-review.mjs';
import {dailyReviewWorklist} from '../src/market/phase15-daily-review.mjs';
import {supplierReports,hySettlement} from '../src/market/phase15-source-brief.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
import {yahooBase} from '../src/market/phase15-yahoo-vix.mjs';
const json=(dir,file)=>JSON.parse(readFileSync(join(dir,file),'utf8'));
const end='2026-12-28',now=new Date('2026-12-29T06:20:00Z');
const read=async(dir,k)=>(await parseFeed(k,readFileSync(join(dir,k)),end)).rows;
const cents=n=>Math.round(n*100);
const dayMap=rows=>new Map(rows.map(r=>[r.date,r.value]));
function precision(rows,table,ndx){
 const ms=[],affected=[],display=[];
 assert.equal(table.length,rows.length);
 const pairs=rows.map(({date},i)=>{
  const trader=Number(table[i].split(',')[1]),yahoo=ndx.get(date);
  assert.ok(Number.isFinite(trader)&&Number.isFinite(yahoo));
  if(cents(yahoo)!==cents(trader)){
   // Conditional model: a common unrounded level rounded independently to
   // two decimals and binary32 (nearest). It does not assert vendor storage.
   const halfUlp=2**(Math.floor(Math.log2(yahoo))-24);
   const limit=0.005+halfUlp;
   ms.push({date,differenceCents:cents(yahoo)-cents(trader),fitsFloat32:Math.fround(yahoo)===yahoo,
    absDifference:+Math.abs(yahoo-trader).toFixed(8),maxRoundingDistance:limit,
    possibleFromSharedLevel:Math.abs(yahoo-trader)<=limit+1e-9&&Math.fround(yahoo)===yahoo});
  }
  return {date,trader,yahoo};
 });
 for(const [i,r] of pairs.entries()){
  if(!i)continue;
  const a=pairs[i-1];
  if(cents(a.trader)===cents(a.yahoo)&&cents(r.trader)===cents(r.yahoo))continue;
  const move=k=>Number((100*(r[k]/a[k]-1)).toFixed(2));
  affected.push(r.date);
  if(move('yahoo')!==move('trader'))display.push(r.date);
 }
 return {sources:['Nasdaq Trader N100','phase 1 Yahoo Finance ^NDX'],first:pairs[0].date,last:pairs.at(-1).date,
  common:pairs.length,differences:ms.length,possibleByModel:ms.filter(m=>m.possibleFromSharedLevel).length,
  affectedWindows:affected.length,differentDisplayedPercentDates:display,details:ms};
}
async function dryRun(fred,benchmarks,dates){
 const feeds=['comp','sox','djia'],stored=new Map(),coverage=[];
 for(const k of feeds){
  const rows=await read(fred,k);
  stored.set(k,rows);
  const actual=new Set(rows.map(r=>r.date)),expected=dates.filter(d=>d>=rows[0].date&&d<=end);
  coverage.push({series:DAILY[k].symbol,first:rows[0].date,last:rows.at(-1).date,days:rows.length,
   missing:expected.filter(d=>!actual.has(d)),extra:[...actual].filter(d=>!expected.includes(d))});
 }
 const full=await collect({now,feeds,load:async k=>({...json(fred,k+'.meta'),body:readFileSync(join(fred,k))})});
 // Test a sliced fixture using only existing numbers. No receipt from this replay is persisted.
 const requests=[];
 const load=async(k,e,_,s)=>{
  const rows=stored.get(k).filter(r=>r.date>=s&&r.date<=e);
  requests.push({feed:k,from:s,through:e,rows:rows.length});
  return {url:dailyUrl(k,e,s),retrievedAt:now.toISOString(),body:Buffer.from(['observation_date,'+DAILY[k].symbol,...rows.map(r=>r.date+','+r.value)].join('\n'))};
 };
 const next=await collect({now,feeds,benchmarks,load});
 assert.ok(full.documents.length>0);
 assert.deepEqual(next.documents.map(d=>d.document_key),full.documents.map(d=>d.document_key));
 const used=requests.length;
 const again=await collect({now,feeds,benchmarks,load,seen:next.documents});
 assert.equal(again.documents.length,0);assert.equal(requests.length,used);
 return {coverage,mode:'offline sliced fixtures only',fullRows:coverage.reduce((s,x)=>s+x.days,0),
  slicedRows:requests.reduce((s,r)=>s+r.rows,0),requests,equalCandidateKeys:next.documents.length,repeatRequests:requests.length-used};
}
async function volatility(cache,dates){
 const from='2023-12-29';
 const cboe=dayMap(await read(cache,'vix')),fred=dayMap(await read(cache,'vixfred'));
 const both=dates.filter(d=>d>=from&&cboe.has(d)&&fred.has(d));
 const missing=dates.filter(d=>d>=from&&cboe.has(d)&&!fred.has(d));
 const [a,b]=yahooBase;
 const hy=dayMap(await read(cache,'hy'));
 const cohort=dates.filter(d=>d>=[...hy.keys()][0]&&d<=end);
 return {kind:'observations / derived changes',from,through:end,commonEquityDays:dates.filter(d=>d>=from).length,
  both:both.length,different:both.filter(d=>cboe.get(d)!==fred.get(d)),cboeOnly:missing,
  missingCboe:dates.filter(d=>d>=from&&!cboe.has(d)),hyNoObservation:cohort.filter(d=>!hy.has(d)),
  lastYahooPair:[a[0],b[0]],yahooPoints:(cents(b[1])-cents(a[1]))/100,
  yahooPercent:+(100*(b[1]/a[1]-1)).toFixed(4),pairedFREDThrough:[...fred.keys()].at(-1)};
}
export async function review214(pub,fred,cache){
 const work=dailyReviewWorklist(),q=reviewQueue(),ledger=json('docs','phase15-b192-live-acceptance-20261229.json');
 const deps=dependencies(ledger.cells,q.tasks),prior=json('docs','phase15-b211-review-20261229.json');
 assert.deepEqual(q.tasks,prior.tasks);assert.deepEqual(deps,prior.remaining);
 assert.equal(work.length,47);assert.deepEqual(q.decisions,{pass:75,fail:26,blocked:253});
 const benchmarks=json(pub,'market-index-benchmarks.json'),pair=validateMarketBenchmarkReport(benchmarks,{today:now});
 const ndx=new Map(pair.get('NDX').map(r=>[r.date,r.close])),dates=pair.get('SPX').map(r=>r.date).filter(d=>ndx.has(d)&&d<=end);
 const table=readFileSync(join(cache,'trader'),'utf8').trim().split(/\r?\n/).slice(1);
 const inventory=supplierReports.filter(r=>r.date==='2026-12-09');
 assert.equal(inventory.length,2);assert.deepEqual(quantitySeries(supplierReports),[]);
 const cdx=Object.entries(json(cache,'rates')).filter(([d,r])=>d<=end&&r.idx?.['CDX.NA.HY']?.['5y']?.exp===hySettlement.maturity)
  .map(([d,r])=>({date:d,...r.idx['CDX.NA.HY']['5y']}));
 assert.equal(cdx.length,61);
 return {batch:'B214',asOf:'2026-12-29',offline:true,liveReads:0,writes:0,trackerCompared:false,formalResult:null,accepted:0,
  indicators:work.length,slots:ledger.cells.length,decisions:q.decisions,prior:'phase15-b211-review-20261229.json',
  reviewed:q.tasks.length,needsBoth:q.tasks.filter(t=>t.next==='tracker-row-and-display').length,
  sameEditionDisplay:q.tasks.filter(t=>t.next==='same-edition-display-or-recheck-both').map(t=>t.item),
  fred:await dryRun(fred,benchmarks,dates),ndx:precision(await read(cache,'trader'),table,ndx),
  volatility:await volatility(cache,dates),cdx:{source:'https://irates.today/credit.html',kind:'daily aggregate',days:cdx.length,
   priceModel:cdx.filter(r=>r.model==='price').length,withSideAndInstant:cdx.filter(r=>r.side&&r.instant).length,
   sameClose:null},inventory,quantity:null,forecastMargin:null};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await review214(...process.argv.slice(2)),null,2));
