// Offline-only replay against the saved December files. No acceptance writes.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {review217} from './phase15-b217-review.mjs';
import {reviewQueue} from './phase15-b210-review.mjs';
import {stamp} from './phase15-b208-review.mjs';
import {hySettlement} from '../src/market/phase15-source-brief.mjs';
import {scalarNumber,pointDetail} from '../src/ui/phase15-scalar-chart.mjs';
import {fmt} from '../src/ui/phase15-mobile-charts.mjs';
const text=(dir,k)=>readFileSync(join(dir,k),'utf8');
const json=(dir,k)=>JSON.parse(text(dir,k));
function comparison(cache,symbol,series,margin){
 const [head,...rows]=text(cache,symbol).trim().split(/\r?\n/);
 assert.equal(head,'observation_date,'+symbol);
 const dates=new Set(),outside=[];
 for(const row of rows){
  const [d,q]=row.split(','),v=series.get(d);
  assert.ok(!dates.has(d)&&Number.isFinite(v)&&q&&Number.isFinite(+q));
  dates.add(d);
  if(Math.abs(v-Number(q))>margin(v)+1e-9)outside.push(d);
 }
 assert.equal(dates.size,18);
 return {symbol,common:dates.size,outside,sharedLevelProven:false};
}
function rates(pub,cache){
 const rows=json(pub,'market-trends-public-review.json').observations
  .filter(r=>r.source_symbol==='^TNX'&&r.trading_date>='2026-12-01'&&r.trading_date<='2026-12-28')
  .map(r=>[r.trading_date,Number(r.close_price)]).sort();
 const item={id:'us10y',unit:'%'},values=new Map(),deltas=[];
 let prev;
 for(const [date,value] of rows){
  const display=scalarNumber(item,value);
  assert.equal(display,fmt(value,3));
  assert.ok(pointDetail(item,{date,value},{value}).text.includes(display+' %'));
  const old=Math.round(+fmt(value,2)*100)*10,current=Math.round(+display*1000);
  values.set(date,current/1000);
  if(prev)deltas.push({from:prev.date,to:date,oldBp:(old-prev.old)/10,newBp:(current-prev.current)/10});
  prev={date,current,old};
 }
 assert.equal(values.size,19);assert.equal(rows.length,19);
 const fx=new Map(json(pub,'recent-usdkrw-history.json').rows.map(r=>[r.date,r.close]));
 // Rounding envelope only. Never equate the instruments or change stored levels.
 return {symbol:'^TNX',days:values.size,intervals:deltas.length,
  changed:deltas.filter(d=>d.oldBp!==d.newBp).length,
  maxAbsChangeBp:+Math.max(...deltas.map(d=>Math.abs(d.oldBp-d.newBp))).toFixed(1),
  hidden:deltas.filter(d=>!d.oldBp&&d.newBp),last:deltas.at(-1),
  rateVsDgs10:comparison(cache,'DGS10',values,()=>0.0005+0.005),
  krwVsDexkous:comparison(cache,'DEXKOUS',fx,v=>{
   assert.equal(Math.fround(v),v);
   return 0.005+2**(Math.floor(Math.log2(v))-24);
  })};
}
function clocks(cache){
 const data=json(cache,'rates'),{maturity,valuation}=hySettlement;
 const dates=Object.keys(data).filter(d=>d>='2026-09-28'&&d<=valuation&&
  data[d]?.idx?.['CDX.NA.HY']?.['5y']?.exp===maturity).sort();
 const fourHours=[];
 const points=dates.map(d=>{
  const ny=stamp(d,'America/New_York'),london=stamp(d,'Europe/London');
  const gap=(Date.parse(ny)-Date.parse(london))/3600000;
  assert.ok(gap===4||gap===5);if(gap===4)fourHours.push(d);
  return {day:d,ny,london};
 });
 assert.equal(points.at(-1).day,valuation);
 return {maturity,sameExpiryDays:dates.length,fourHours,fiveHours:dates.length-fourHours.length,
  referenceClocksOnly:points.at(-1),versionVerified:false,actualClose:null};
}
export async function review218(pub,fred,cache,archive){
 const b=await review217(pub,fred,cache,archive);
 assert.deepEqual(b,json('docs','phase15-b217-review-20261229.json'));
 const {indicators,slots,accepted,decisions,distinctItems,needsBoth,sameEditionDisplay,yahoo}=b;
 const {tasks}=reviewQueue(),groups={},criteria={};
 for(const {item,criterion,batch,next} of tasks){
  assert.ok(b.packets.some(p=>p.item===item&&p.next===next&&p.checks.some(c=>c.criterion===criterion)));
  (groups[batch]??=[]).push(item+'@'+criterion);
  criteria[criterion]=(criteria[criterion]||0)+1;
 }
 assert.equal(new Set(Object.values(groups).flat()).size,decisions.fail);
 return {batch:'B218',asOf:b.asOf,offline:true,liveAccountReads:0,writes:0,trackerCompared:false,
  indicators,slots,accepted,decisions,distinctItems,needsBoth,sameEditionDisplay,criteria,groups,
  yahoo,precision:rates(pub,cache),cdx:clocks(cache),quantity:null,forecastMargin:null};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await review218(...process.argv.slice(2)),null,2));
