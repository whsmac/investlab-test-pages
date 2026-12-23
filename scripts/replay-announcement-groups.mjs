// Offline only. Feed research/history.json via stdin. Emit aggregate counts only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {discoverMoves} from "../src/analysis/phase2-event-discovery.mjs";
import {createMoveReview} from "../src/analysis/phase2-move-review-groups.mjs";
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
// The unit here is a documented announcement date, never an inferred cause.
const {records}=JSON.parse(readFileSync(new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url)));
const ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
const events=new Map(records.map(r=>[ny.format(new Date(r.publishedAt)),r.statementUrl]));
assert.equal(events.size,records.length);
const windows=[1,3,5],thresholds=[1,3],direction='both';
const inputs=['NDX','SPX'].map(ticker=>{
 const rows=data.series[ticker].rows;
 const options={ticker,windows,thresholds,direction};
 const moves=[...events.keys()].map(date=>discoverMoves(rows,{...options,from:date,to:date,asOf:date}));
 for(const move of moves)for(const n of windows)assert.equal(move.coverage.completeWindowCounts[n],1);
 const completeWindowCounts=Object.fromEntries(windows.map(n=>[n,events.size]));
 return {...options,move:{hits:moves.flatMap(m=>m.hits),coverage:{completeWindowCounts}}};
});
const review=createMoveReview(inputs);
const dates=new Set(review.items.map(x=>x.date));
for(const date of dates){
 const ids=review.items.filter(x=>x.date===date).map(x=>x.id);
 assert.ok(events.get(date));
 review.assign(ids,'발표일 일치만 확인 · '+date+' · '+events.get(date));
}
// A missing declaration blocks precisely those conditions it touches.
const saved=review.snapshot();
let withheld=0,unaffected=0;
for(const omitted of saved.events){
 const partial=createMoveReview(inputs);
 partial.restore({...saved,events:saved.events.filter(e=>e!==omitted)});
 const result=partial.report();
 assert.equal(result.total.declaredEvents,null);
 assert.equal(result.total.pending,omitted.members.length);
 for(const [i,r] of result.rows.entries()){
  const affected=omitted.members.some(x=>x.ticker===r.ticker&&x.window===r.window&&
   x.direction===r.direction&&x.thresholds.includes(r.threshold));
  if(affected){
   withheld++;
   assert.equal(r.declaredEvents,null);
  }else{
   unaffected++;
   assert.equal(r.declaredEvents,review.report().rows[i].declaredEvents);
  }
 }
 assert.equal(partial.restore(saved),1);
 assert.equal(partial.report().total.declaredEvents,dates.size);
}
const restored=createMoveReview(inputs);
assert.equal(restored.restore(JSON.parse(JSON.stringify(review.snapshot()))),dates.size);
const report=restored.report();
assert.deepEqual(report,review.report());
assert.equal(report.total.declaredEvents,dates.size);
assert.equal(report.independentEvents,null);
assert.equal(report.causalityVerified,false);
assert.equal(report.modelEligible,false);
const sets=report.rows.map(r=>{
 const rows=data.series[r.ticker].rows;
 const matches=new Set();
 for(const date of events.keys()){
  const i=rows.findIndex(x=>x.date===date);
  assert.ok(i>=r.window);
  const base=rows[i-r.window].close;
  const delta=(rows[i].close-base)*(r.direction==='up'?1:-1);
  if(100*delta>=base*r.threshold)matches.add(date);
 }
 assert.equal(r.observed,events.size);
 assert.equal(r.hits,matches.size);
 assert.equal(r.declaredEvents,matches.size);
 return matches;
});
let pairs=0,shared=0;
for(let i=0;i<sets.length;i++)for(let j=0;j<i;j++){
 const pair=restored.compareConditions(i,j);
 const union=new Set([...sets[i],...sets[j]]);
 const both=sets[i].size+sets[j].size-union.size;
 assert.equal(pair.declaredEvents,union.size);
 assert.equal(pair.partition.both.length,both);
 assert.equal(pair.partition.leftOnly.length,sets[i].size-both);
 assert.equal(pair.partition.rightOnly.length,sets[j].size-both);
 assert.equal(pair.independentEvents,null);
 pairs++;
 if(both&&report.rows[i].ticker!==report.rows[j].ticker)shared++;
}
console.log({withheld,unaffected,announcements:events.size,conditions:sets.length,hits:report.rows.reduce((n,r)=>n+r.hits,0),
 intervals:report.total.hits,dates:dates.size,pairs,crossIndexPairsSharingDates:shared});

// Multi-condition review. Recompute the frequency of each announcement from
// the price-based sets above, independently of the saved group ownership.
function checkSelection(indices){
 const result=restored.summarizeConditions(indices);
 const distribution=indices.map(()=>0),intervalKeys=new Set();
 let hits=0;
 for(const date of events.keys()){
  let matched=0;
  for(const i of indices){
   if(!sets[i].has(date))continue;
   matched++;
   const {ticker,window,direction}=report.rows[i];
   intervalKeys.add([date,ticker,window,direction].join('|'));
  }
  hits+=matched;
  if(matched)distribution[matched-1]++;
 }
 assert.deepEqual(result.distribution,distribution);
 assert.equal(result.conditionHits,hits);
 assert.equal(result.hits,intervalKeys.size);
 assert.equal(result.declaredEvents,distribution.reduce((sum,n)=>sum+n,0));
 assert.equal(result.independentEvents,null);
 assert.equal(restored.conditionMembers(indices).size,intervalKeys.size);
 return result;
}
const all=sets.map((_,i)=>i);
let triples=0;
for(const i of all)for(let j=0;j<i;j++)for(let k=0;k<j;k++){
 checkSelection([i,j,k]);
 triples++;
}
const combined=checkSelection(all);
for(const omitted of saved.events){
 const partial=createMoveReview(inputs);
 partial.restore({...saved,events:saved.events.filter(e=>e!==omitted)});
 const held=partial.summarizeConditions(all);
 assert.equal(held.pending,omitted.members.length);
 assert.equal(held.distribution,null);
 assert.equal(held.declaredEvents,null);
 assert.equal(partial.restore(saved),1);
 assert.deepEqual(partial.summarizeConditions(all),combined);
}
console.log({triples,combined,restoredOmissions:saved.events.length});

// Independent date-axis dynamic program. Compare both endpoint conventions.
function verifySamples(review,indices){
 const sample=review.sampleWindows(indices);
 const ids=review.conditionMembers(indices);
 const starts=new Map(),dates=new Set();
 for(const h of review.items){
  if(!ids.has(h.id))continue;
  dates.add(h.date);dates.add(h.baseDate);
  if(!starts.has(h.date))starts.set(h.date,[]);
  starts.get(h.date).push(h.baseDate);
 }
 for(const key of ['disjointReturns','disjointPrices']){
  const best=new Map();
  let total=0;
  for(const day of [...dates].sort()){
   const previous=total;
   for(const base of starts.get(day)??[])total=Math.max(total,1+best.get(base));
   best.set(day,key==='disjointPrices'?previous:total);
  }
  assert.equal(sample[key].length,total);
 }
 return [sample.intervals,sample.disjointReturns.length,sample.disjointPrices.length];
}
const history=createMoveReview(inputs.map(({ticker})=>{
 const options={ticker,direction,windows,thresholds};
 return {...options,move:discoverMoves(data.series[ticker].rows,{...options,from:'2021-01-01',to:'2023-12-31',asOf:'2023-12-31'})};
}));
for(const r of [restored,history]){
 for(const i of all)verifySamples(r,[i]);
 console.log('intervals, separate returns, separate prices',verifySamples(r,all));
}
