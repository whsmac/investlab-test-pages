// Compare only archived observations. Never fetch, write an account row or assign acceptance.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {parseFeed} from '../scripts/phase15-account-collect.mjs';
import {H41_BASIS_REFERENCE as h41} from '../src/market/phase15-h41-basis-reference.mjs';
import {supplierReports,hySettlement,hyAnnex} from '../src/market/phase15-source-brief.mjs';
import {indexQuoteCheck,reviewQueue} from './phase15-b210-review.mjs';
import {dependencies} from './phase15-b211-review.mjs';
import {dailyReviewWorklist} from '../src/market/phase15-daily-review.mjs';
import {validateMarketBenchmarkReport} from '../src/market/market-index-validation.mjs';
const json=(dir,name)=>JSON.parse(readFileSync(join(dir,name),'utf8'));
const from='2023-12-29',end='2026-12-28';
const round=x=>Number(x.toFixed(6));
const cents=x=>Math.round(x*100);
function series(rows){
 const map=new Map();
 for(const {date,value} of rows){
  if(date<from||date>end)continue;
  assert.ok(Number.isFinite(value)&&!map.has(date));
  map.set(date,cents(value));
 }
 return map;
}
// Keep the same Cboe levels. Only the preceding observation date changes.
export function calendarEffect(rows,sessions){
 const cboe=series(rows),days=[...cboe.keys()].sort();
 let previous=null,compared=0;
 const affected=[];
 for(let i=0;i<days.length;i++){
  const d=days[i];
  if(!sessions.has(d))continue;
  if(previous){
   compared++;
   const prior=days[i-1];
   if(previous!==prior){
    const native=cboe.get(d)-cboe.get(prior),aligned=cboe.get(d)-cboe.get(previous);
    affected.push({day:d,prior,previous,nativeMove:native/100,commonSessionMove:aligned/100,
     directionDiffers:Math.sign(native)!==Math.sign(aligned),opposite:native*aligned<0});
   }
  }
  previous=d;
 }
 return {source:'Cboe',calendar:'stored Yahoo SPX and NDX dates only',compared,affected,
  changed:affected.filter(x=>x.nativeMove!==x.commonSessionMove).length,opposite:affected.filter(x=>x.opposite).length};
}
function credit(rows,rates){
 const hy=series(rows),raw=Object.entries(rates).filter(([day,r])=>day<=end&&r.idx?.['CDX.NA.HY']?.['5y']?.exp===hySettlement.maturity)
  .map(([date,r])=>({date,...r.idx['CDX.NA.HY']['5y']})).sort((a,b)=>a.date.localeCompare(b.date));
 const common=raw.filter(r=>hy.has(r.date)&&Number.isFinite(r.bp));
 assert.ok(common.length>1);
 const moves=common.slice(1).map((r,i)=>({day:r.date,previous:common[i].date,hyChangeBp:hy.get(r.date)-hy.get(common[i].date),
  cdxModelChangeBp:round(r.bp-common[i].bp),acrossAnnex:common[i].date<hyAnnex.annex&&r.date>=hyAnnex.annex}));
 const sameEditionWindow=moves.filter(r=>!r.acrossAnnex);
 const impact=r=>r.hyChangeBp*r.cdxModelChangeBp;
 return {hy:'FRED BAMLH0A0HYM2 % converted to bp',cdx:'irates.today model bp, not an observed index close',
  common:common.length,first:common[0].date,last:common.at(-1).date,withinWindows:sameEditionWindow.length,
  opposite:sameEditionWindow.filter(r=>impact(r)<0).map(r=>r.day),flatOneSide:sameEditionWindow.filter(r=>impact(r)===0&&(r.hyChangeBp||r.cdxModelChangeBp)).length,
  crossingExcluded:moves.filter(r=>r.acrossAnnex).map(r=>r.day),sameDay:common.at(-1).date===hySettlement.valuation,
  sessions:raw.length,provided:Object.fromEntries(['red','version','instant','side','zone'].map(k=>[k,raw.filter(r=>r[k]!=null).length])),
  actualCloses:raw.filter(r=>indexQuoteCheck(r,r).equal===true).length,verifiedMatch:null};
}
function nqVolume(archive,cache){
 const repeated=(dir,name)=>{
  const [head,...lines]=readFileSync(join(dir,name),'utf8').trim().split(/\r?\n/);
  assert.equal(head,'Date,Open,Close,High,Low,Volume,Adj Close');
  const data=lines.map(line=>line.split(',')).filter(([date])=>date<='2026-12-24');
  assert.ok(data.every(([day,,,,,value],i)=>/^\d+$/.test(value)&&(!i||data[i-1][0]<day)));
  return {days:data.map(r=>r[0]),repeated:data.filter((r,i)=>i&&r[5]===data[i-1][5]).map(r=>r[0])};
 };
 const first=repeated(archive,'Yahoo_NQ_daily_20261224.csv'),second=repeated(cache,'nq');
 assert.deepEqual(first.days,second.days);
 return {common:first.days.length,pairs:first.days.length-1,previousRepeats:first.repeated.length,
  subsequentRepeats:second.repeated.length,onlyInSubsequent:second.repeated.filter(d=>!first.repeated.includes(d)),
  cause:null,revisionAccepted:false};
}
function h41Impact(){
 return {observation:h41.observation,publication:h41.publication,source:h41.sourceUrl,unit:'USD million',
  rows:Object.entries(h41.rows).map(([id,r])=>({id,wednesdayMinusAverage:r.wednesday-r.average,
   differencePctOfAverage:round(100*(r.wednesday-r.average)/r.average),weeklyChangeOfAverage:r.averageWeeklyChange}))};
}
export function marginEvidence(data){
 assert.equal(data.format,'INVESTLAB_NDX_MEMBER_QUARTERLY_V1');
 assert.ok(data.forecast===false&&data.basis==='current-members-backcast');
 assert.ok(data.rows.every(r=>r.quarter<'2027-Q1'));
 return {source:data.source,membership:data.membershipAsOf,statementDate:data.statementExtractAsOf,
  publication:data.publishedOn,basis:data.basis,actualQuarters:data.rows.length,latest:data.rows.at(-1).quarter,
  latestMarginCoverage:data.latestMarginCompanies,latestGrowthCoverage:data.latestGrowthCompanies,total:data.totalCompanies,
  identicalSamplePossible:data.latestMarginCompanies===data.latestGrowthCompanies,forecast2027:null};
}
export async function review212(pub,cache,archive){
 const q=reviewQueue(),ledger=json('docs','phase15-b192-live-acceptance-20261229.json');
 const deps=dependencies(ledger.cells,q.tasks);
 const work=dailyReviewWorklist();assert.equal(work.length,47);
 const pair=validateMarketBenchmarkReport(json(pub,'market-index-benchmarks.json'),{today:new Date('2026-12-29T06:20:00Z')});
 const ndx=new Set(pair.get('NDX').map(r=>r.date)),sessions=new Set(pair.get('SPX').map(r=>r.date).filter(d=>ndx.has(d)));
 const daily=async k=>(await parseFeed(k,readFileSync(join(cache,k)),end)).rows;
 const inventory=supplierReports.filter(r=>/\/(RP261202YC|RP260930DA)$/.test(r.url));
 assert.equal(inventory.length,2);
 const prior=json('docs','phase15-b211-review-20261229.json');
 assert.deepEqual(prior.tasks,q.tasks);assert.deepEqual(prior.remaining,deps);
 const next=Object.fromEntries(['value_source','history_reference','interpretation'].map(criterion=>{
  const tasks=q.tasks.filter(t=>t.criterion===criterion);
  return [criterion,{trackerAndDisplay:tasks.filter(t=>t.next==='tracker-row-and-display').map(t=>t.item),
   displayIfEditionUnchanged:tasks.filter(t=>t.next==='same-edition-display-or-recheck-both').map(t=>t.item)}];
 }));
 const verified=Object.values(next).flatMap(g=>Object.values(g).flat());
 assert.equal(verified.length,26);
 return {batch:'B212',asOf:'2026-12-29',trackerCompared:false,formalResult:null,liveReads:0,writes:0,offline:true,
  indicators:work.length,slots:ledger.cells.length,decisions:q.decisions,accepted:0,failedItems:deps.affectedItems,linked:deps.linkedCount,
  next,evidence:'phase15-b211-review-20261229.json',h41:h41Impact(),vixCalendar:calendarEffect(await daily('vix'),sessions),
  nq:nqVolume(archive,cache),credit:credit(await daily('hy'),json(cache,'rates')),ndxMargin:marginEvidence(json(archive,'FilingsReport_NDX_member_quarterly_20261223.json')),
  inventory,quantity:null};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await review212(...process.argv.slice(2)),null,2));
