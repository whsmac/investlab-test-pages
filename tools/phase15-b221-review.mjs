// Read-only replay of archived editions. No candidate is merged into a live series.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {review220} from './phase15-b220-review.mjs';
import {DAILY} from '../src/market/phase15-account-daily.mjs';
import {accountFeeds} from '../src/market/phase15-account-receipts.mjs';
import {byId,PERIODS} from '../src/market/phase15-registry.mjs';
import {periodView} from '../src/market/phase15-model.mjs';
import {yahooBase} from '../src/market/phase15-yahoo-vix.mjs';
import {supplierReports} from '../src/market/phase15-source-brief.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
const day='2026-12-28',prior='2026-12-24';
const read=(dir,name)=>readFileSync(join(dir,name),'utf8');
const json=(dir,name)=>JSON.parse(read(dir,name));
function series(dir,name,col=1){
 const rows=[];
 for(const line of read(dir,name).trim().split(/\r?\n/).slice(1)){
  const fields=line.split(','),value=Number(fields[col]);
  if(!fields[col]?.trim()||fields[col]==='.')continue;
  const date=fields[0].replace(/^(\d\d)\/(\d\d)\/(\d{4})$/,'$3-$1-$2');
  if(date>day)continue;
  assert.ok(Number.isFinite(value)&&(!rows.length||rows.at(-1).date<date));
  rows.push({date,value});
 }
 return rows;
}
const round=n=>+n.toFixed(4);
function impact(id,editions){
 const ends=editions.map(rows=>rows.at(-1).date);
 const result=PERIODS.map(({id:p})=>{
  const views=editions.map(rows=>periodView(byId.get(id),rows,p));
  const starts=views.map(v=>v.baseline??null);
  const changes=views.map(v=>v.change?round(v.change.value):null);
  return {period:p,starts,changes,unit:views.find(v=>v.change)?.change.unit??null};
 });
 const all=result.filter(r=>r.changes.every(v=>v!==null));
 return {ends,result,comparable:all.length,affected:all.filter(r=>new Set(r.changes).size>1).map(r=>r.period),
  direction:all.filter(r=>new Set(r.changes.map(Math.sign)).size>1).map(r=>r.period)};
}
function diagnose(fred,cache,archive){
 const recent=series(cache,'nq',2),initial=series(archive,DAILY.nq.file,2);
 const base=initial.at(-1),revised=recent.at(-2);
 assert.deepEqual([base.date,revised.date,recent.at(-1).date],[prior,prior,day]);
 assert.equal(revised.value-base.value,26);
 // Counterfactual: vary only the disputed prior, hold all other quotes constant.
 const nq=impact(DAILY.nq.id,[recent.map(r=>r.date===prior?base:r),recent]);
 assert.deepEqual(nq.affected,['1d']);
 const cnn=[series(archive,'FearGreedFlow_daily_20261228.csv'),series(archive,DAILY.sentiment.file),
  series(fred,'sentiment'),series(cache,'sentiment')];
 assert.ok(cnn.every(a=>a.at(-1).date===day));
 const fear=impact(DAILY.sentiment.id,cnn);
 const cboe=series(cache,'vix',4),vixcls=series(cache,'vixfred');
 assert.equal(vixcls.at(-1).date,prior);
 assert.deepEqual(cboe.slice(-2).map(r=>[r.date,r.value]),[...yahooBase]);
 const same=impact('vix',[cboe.filter(r=>r.date<=prior),vixcls]);
 const stale=impact('vix',[cboe,vixcls]);
 const hy=series(cache,'hy');assert.equal(hy.at(-1).date,prior);
 return {method:'보고 판본별 변화 계산 · 분리 검토용 · 확정값·트래커 대조 아님',
  sources:Object.fromEntries(['nq','sentiment','vix','vixfred','hy'].map(k=>[k,json(cache,k+'.meta')])),
  nq:{order:['12/24 기존 기준값 가정','12/24 후속 기준값 가정'],...nq},
  sentiment:{order:['12/28 보관','12/29 장후 보관',json(fred,'sentiment.meta').retrievedAt,json(cache,'sentiment.meta').retrievedAt],...fear},
  vix:{order:['Cboe','FRED VIXCLS'],same,stale,yahooClosePairMatches:true},
  hy:{through:prior,observationOn28:null}};
}
export async function review221(pub,fred,cache,archive){
 const b=await review220(pub,fred,cache,archive);
 assert.deepEqual(b,json('docs','phase15-b220-review-20261229.json'));
 const {indicators,slots,accepted,decisions,criteria,needsBoth,sameEditionDisplay,yahoo}=b;
 const checks=b.checks.map(({key,focus,next})=>({key,focus,next,
  accountRoutes:[...accountFeeds,'yvix'].filter(f=>DAILY[f].id===key.split('@')[0])}));
 assert.equal(new Set(checks.map(r=>r.key)).size,26);
 const supplier=supplierReports.filter(r=>r.url.endsWith('/RP260520SX'));
 assert.equal(supplier.length,1);assert.deepEqual(quantitySeries(supplierReports),[]);
 return {batch:'B221',asOf:b.asOf,offline:true,liveAccountReads:0,writes:0,trackerCompared:false,
  indicators,slots,accepted,decisions,criteria,needsBoth,sameEditionDisplay,yahoo,
  diagnostic:diagnose(fred,cache,archive),supplier,quantity:null,forecastMargin:null,cdxIndexClose:null,checks};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await review221(...process.argv.slice(2)),null,2));
