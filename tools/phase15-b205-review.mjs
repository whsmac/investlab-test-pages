// Offline comparison of existing snapshots only. Output dates and agreement counts, never account values.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseApClose} from '../src/market/phase15-ap-close-local-report.mjs';
import {parseFeed} from '../scripts/phase15-account-collect.mjs';
import {compareIndices} from '../src/market/phase15-mobile.mjs';
import {overviewModel} from '../src/market/phase15-overview-model.mjs';
import {loadPhase15} from '../src/market/phase15-model.mjs';
import {PERIODS} from '../src/market/phase15-registry.mjs';
import {reviewMap} from './phase15-b202-review.mjs';

export function compareDisplay(primary,peer){
 const group=rows=>{
  const m=new Map();
  for(const {date,value} of rows){
   assert.ok(!m.has(date)&&Number.isFinite(value));m.set(date,value);
  }
  return m;
 };
 const a=group(primary),b=group(peer);
 const days=[...a.keys()].filter(d=>b.has(d)).sort();
 assert.ok(days.length);
 const cents=n=>Number(n.toFixed(2));
 const diff=days.filter(d=>cents(a.get(d))!==cents(b.get(d)));
 return {common:days.length,first:days[0],last:days.at(-1),sameAtTwoDecimals:days.length-diff.length,
  differenceDates:diff,aboveOneHundredth:diff.filter(d=>Math.round(100*Math.abs(cents(a.get(d))-cents(b.get(d))))>1)};
}
export async function review205({publicDir,traderFile,fredDir,apFile}){
 const read=p=>JSON.parse(readFileSync(p));
 const ledger=read('docs/phase15-b201-offline-evidence-20261229.json');
 const prior=read('docs/phase15-b204-review-20261229.json');
 assert.deepEqual(reviewMap(ledger),prior.review);
 const state=await loadPhase15({origin:'http://127.0.0.1:8765/market-trends.html',today:new Date('2026-12-29T06:00:00Z'),
  fetcher:async url=>{
   const file=new URL(url).pathname.split('/').at(-1);
   return new Response(readFileSync(join(file.startsWith('fomc-')?'docs/phase2':publicDir,file)),{headers:{'content-type':'application/json'}});
  }});
 assert.deepEqual(Object.keys(state.errors),[]);
 const periods=PERIODS.map(({id})=>{
  const [a,b]=['nasdaq100','sp500'].map(k=>overviewModel(state.items.get(k),id));
  const pair=compareIndices(a,b);assert.ok(pair);
  const {start,end,lines}=pair;
  assert.ok(lines.every((s,i)=>Math.abs(s.change-[a,b][i].view.change.value)<1e-8));
  return {period:id,start,end,common:lines[0].points.length};
 });
 const raw=readFileSync(traderFile),day='2026-12-28';
 const {rows}=await parseFeed('trader',raw,day);
 const [header,...body]=raw.toString().trim().split(/\r?\n/);
 assert.ok(header.startsWith('"Date","N100","Financial100","Composite"'));
 assert.equal(rows.length,body.length);
 const daily=body.map((s,i)=>{
  const fields=s.split(',').map(x=>x.replaceAll('"','')).map(Number);
  const {date,value}=rows[i];
  assert.equal(fields[3],value);assert.ok(fields[7]<=fields[1]&&fields[1]<=fields[6]&&fields[1]>0);
  return {date,value:fields[1]};
 });
 const ndxToN100=compareDisplay(state.items.get('nasdaq100').rows,daily);
 const ap=parseApClose(readFileSync(apFile,'utf8'));
 const reported={};
 for(const [id,feed] of [['nasdaq','comp'],['dow','djia']]){
  const fred=(await parseFeed(feed,readFileSync(join(fredDir,feed)),day)).rows;
  reported[id]={day,match:fred.find(r=>r.date===day)?.value===ap.find(r=>r.id===id).close};
  if(feed==='comp')reported[id].overlap=compareDisplay(fred,rows);
 }
 const fx=file=>read(join(publicDir,file+'.json')).rows.filter(r=>r.ticker==='USDKRW').map(r=>({date:r.date,value:r.close}));
 return {formalResult:null,trackerCompared:false,slots:ledger.cells.length,prior:ledger.summary.prior,
  mismatchCount:prior.review.length,periods,ndxToN100,reported,fxSources:compareDisplay(fx('portfolio-public-history'),fx('recent-usdkrw-history'))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [publicDir,traderFile,fredDir,apFile]=process.argv.slice(2);
 console.log(JSON.stringify(await review205({publicDir,traderFile,fredDir,apFile}),null,2));
}
