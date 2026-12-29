// Archived editions only. Recompute UI period changes without calling a server or altering a decision.
import {reviewQueue} from './phase15-b210-review.mjs';
import {cmeColumns} from './phase15-b204-review.mjs';
import {parseFeed} from '../scripts/phase15-account-collect.mjs';
import {supplierReports} from '../src/market/phase15-source-brief.mjs';
import {dailyReviewWorklist} from '../src/market/phase15-daily-review.mjs';
import {loadPhase15,periodView,phaseOneEvidence} from '../src/market/phase15-model.mjs';
import {yahooBase} from '../src/market/phase15-yahoo-vix.mjs';
import {readFileSync} from 'node:fs';
import {join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const read=(dir,f)=>readFileSync(join(dir,f),'utf8');
const json=(dir,f)=>JSON.parse(read(dir,f));
const round=n=>Number(n.toFixed(6));
const cents=n=>Number(n.toFixed(2));
const end='2026-12-28';
function csv(dir,name,header){
 const [head,...rest]=read(dir,name).trim().split(/\r?\n/);
 assert.equal(head,header);
 const map=new Map(rest.map(line=>line.split(',')).filter(([day])=>day<=end).map(([day,...row])=>[day,row]));
 assert.equal(map.size,rest.filter(line=>line.slice(0,10)<=end).length);
 return map;
}
function futures(lines,label,contract,days,values){
 const {last,settle}=cmeColumns(lines,label,contract),change=Number(lines[2].split('|')[5]);
 const [prior,current,next]=values;
 assert.equal(current,settle);assert.equal(cents(prior+change),settle);
 const pct=(a,b)=>round(100*(b/a-1));
 const effect=(a,b,x,y)=>({usingLast:pct(a,b),usingSettle:pct(x,y),differencePP:round(100*(y/x-b/a))});
 return {contract,days,changeMatchesSettlement:true,settleMinusLast:cents(settle-last),
  endingAtDifference:effect(prior,last,prior,settle),startingAtDifference:effect(last,next,settle,next),
  outsideEndpoints:effect(prior,next,prior,next),trackerBasis:null};
}
function periods(state){
 return phaseOneEvidence(state).map(({id,rows})=>{
  const def=state.items.get(id);
  const pair=['2026-12-24',end].map(d=>rows.filter(r=>r.date<=d));
  const result=['1d','1w','1m','6m','1y','3y'].map(p=>{
   const [a,b]=pair.map(rs=>periodView(def,rs,p));
   const show=r=>({baseline:r.baseline||null,last:r.latest?.date||null,
    change:r.change?round(r.change.value):null,unit:r.change?.unit||null,status:r.status});
   const comparable=!!a.change&&!!b.change&&a.change.unit===b.change.unit;
   return {period:p,earlier:show(a),later:show(b),directionFlip:comparable?a.change.value*b.change.value<0:null};
  });
  return {id,result};
 });
}
// Join other evidence still needed for each item. Resolving one mismatch never
// promotes adjacent cells. A tracker omission is still an InvestLab review.
export function dependencies(cells,tasks){
 const criteria=['presence','value_source','history_reference','interpretation','update','storage'];
 const groups=new Map();
 for(const c of cells){
  if(!groups.has(c.itemId))groups.set(c.itemId,[]);
  groups.get(c.itemId).push(c);
 }
 assert.equal(groups.size,59);
 for(const group of groups.values()){
  assert.deepEqual(group.map(r=>r.criterion).sort(),[...criteria].sort());
  assert.ok(group.every(r=>['pass','fail','blocked'].includes(r.decision)));
 }
 const pending=cells.filter(c=>c.decision==='blocked');
 const totals=rows=>Object.fromEntries(criteria.map(k=>[k,rows.filter(r=>r.criterion===k).length]));
 const ids=new Set(tasks.map(t=>t.item));
 const key=(id,criterion)=>id+'/'+criterion;
 assert.deepEqual(tasks.map(t=>key(t.item,t.criterion)).sort(),
  cells.filter(c=>c.decision==='fail').map(c=>key(c.itemId,c.criterion)).sort());
 const linked=pending.filter(c=>ids.has(c.itemId));
 const forItem=(item,status)=>groups.get(item).filter(c=>c.decision===status).map(c=>c.criterion);
 const rows=[...ids].map(item=>({item,mismatches:forItem(item,'fail'),additionalChecks:forItem(item,'blocked'),
  independentEvenIfAbsent:linked.filter(c=>c.itemId===item&&c.trackerDisposition==='not-provided').map(c=>c.criterion)}));
 return {allBlocked:totals(pending),blockedOnAffectedItems:totals(linked),affectedItems:rows.length,
  affectedWithOtherChecks:rows.filter(r=>r.additionalChecks.length).length,linkedCount:linked.length,
  independentEvenIfAbsent:totals(pending.filter(c=>c.trackerDisposition==='not-provided')),rows};
}
export async function review211(pub,cache,archive){
 const q=reviewQueue(),work=dailyReviewWorklist();
 assert.equal(work.length,47);assert.equal(q.tasks.length,26);
 assert.deepEqual(q.decisions,{pass:75,fail:26,blocked:253});
 assert.equal(new Set(q.tasks.map(t=>[t.item,t.criterion].join('/'))).size,26);
 const remaining=dependencies(json('docs','phase15-b192-live-acceptance-20261229.json').cells,q.tasks);
 const state=await loadPhase15({origin:'http://127.0.0.1:8765/market-trends.html',today:new Date('2026-12-29T06:20:00Z'),fetcher:async url=>{
  const f=basename(new URL(url).pathname);
  return new Response(readFileSync(join(f.startsWith('fomc-')?'docs/phase2':pub,f)),{headers:{'content-type':'application/json'}});
 }});
 const series=phaseOneEvidence(state);
 assert.equal(series.length,5);
 const values=id=>new Map(series.find(g=>g.id===id).rows.map(r=>[r.date,r.value]));
 const all=periods(state),windows=all.flatMap(r=>r.result);
 const raw=json(cache,'cme'),nqHead='Date,Open,Close,High,Low,Volume,Adj Close';
 const nq=csv(cache,'nq',nqHead),initial=csv(archive,'Yahoo_NQ_daily_20261224.csv',nqHead);
 const nDays=['2026-12-23','2026-12-24',end],cDays=['2026-12-22',...nDays.slice(0,2)];
 assert.equal(+initial.get(nDays[0])[1],+nq.get(nDays[0])[1]);
 assert.equal(+initial.get(nDays[1])[1],cmeColumns(raw.nq,'Thursday, 24 Dec 2026','MAR 27').last);
 const quotes={
  nasdaq100_futures:futures(raw.nq,'Thursday, 24 Dec 2026','MAR 27',nDays,nDays.map(d=>+nq.get(d)[1])),
  wti:futures(raw.cl,'Wednesday, 23 Dec 2026','FEB 27',cDays,cDays.map(d=>cents(values('wti').get(d))))
 };
 const h='date,value,rating',first=csv(archive,'FearGreedFlow_daily_20261229_postclose.csv',h),second=csv(cache,'sentiment',h);
 const f=json(cache,'fgj'),third=new Map(f.dates.map((d,i)=>[d,f.values[i]]));
 const shared=[...second.keys()].filter(d=>first.has(d)&&third.has(d));
 const deltas=shared.filter(d=>+first.get(d)[0]!==+second.get(d)[0]);
 const fgChange=map=>round(+map.get(end)[0]-Number(map.get('2026-12-24')[0]));
 const sentiment={shared:shared.length,deltas,latestVsJsonDifferent:shared.filter(d=>+second.get(d)[0]!==third.get(d)).length,
  firstMove:fgChange(first),laterMove:fgChange(second),ratingUnchanged:first.get(end)[1]===second.get(end)[1],revisionAccepted:false};
 const rows=Object.entries(json(cache,'rates')).flatMap(([date,r])=>{
  const family=r.idx?.['CDX.NA.HY'],five=family?.['5y'];
  if(five?.exp!=='2031-12-20')return [];
  const level=family.levels[five.exp];
  return [{date,familyN:family.n,maturityN:level.n,consistent:['n','price','bp'].every(k=>level[k]===five[k])}];
 });
 assert.equal(rows.length,61);
 const cdx={source:'https://irates.today/cds_series.json',expiry:'2031-12-20',sessions:rows.length,
  exactBucketMatches:rows.filter(r=>r.consistent).length,mixedFamily:rows.filter(r=>r.familyN>r.maturityN).length,
  versionBoundary:rows.filter(r=>r.date>='2026-12-23'),identifiedTrackerCloses:0};
 const sp=values('sp500'),ndx=values('nasdaq100'),from='2023-12-29';
 const common=[...sp.keys()].filter(d=>ndx.has(d)&&d>=from&&d<=end);
 const cboe=new Map((await parseFeed('vix',readFileSync(join(cache,'vix')),end)).rows.map(r=>[r.date,r.value]));
 const fred=csv(cache,'vixfred','observation_date,VIXCLS');
 const peerOnly=[...cboe.keys()].filter(d=>d>=from&&d<=end&&!common.includes(d));
 const validFred=[...fred].filter(([,r])=>r[0]&&Number.isFinite(+r[0]));
 const calendar={from,end,common:common.length,missingAtCboe:common.filter(d=>!cboe.has(d)),peerOnly,
  sameFredOnPeerOnly:validFred.filter(([d,r])=>peerOnly.includes(d)&&+r[0]===cboe.get(d)).length,
  lastFred:validFred.at(-1)[0],yahooEvidence:yahooBase.map(([date,value])=>({date,agreesWithCboe:cboe.get(date)===value}))};
 return {batch:'B211',asOf:'2026-12-29',offline:true,trackerCompared:false,writes:0,formalResult:null,indicators:work.length,
  slots:Object.values(q.decisions).reduce((a,b)=>a+b),accepted:0,remaining,
  snapshotSensitivity:{tested:windows.length,comparable:windows.filter(r=>r.directionFlip!==null).length,
   flips:windows.filter(r=>r.directionFlip).length,series:all},quotes,sentiment,cdx,calendar,
  inventory:supplierReports.filter(r=>/\/(RP261125QD|RP261216WI)$/.test(r.url)),...q};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await review211(...process.argv.slice(2)),null,2));
