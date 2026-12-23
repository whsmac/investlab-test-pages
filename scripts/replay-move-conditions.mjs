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
for(const ticker of ['NDX','SPX']){
 const rows=data.series[ticker].rows;
 const opts={ticker,from:'2024-01-01',to:rows.at(-1).date,windows:[1,3,5,10,20],thresholds:[3,5],direction:'both'};
 const move=discoverMoves(rows,opts);
 const review=createMoveReview([{...opts,move}]);
 const report=review.report();
 assert.equal(report.rows.reduce((n,row)=>n+row.hits,0),move.hits.length);
 assert.equal(report.rows.length,20);
 const expected=report.rows.map(({window,threshold,direction,observed,hits})=>{
  const dates=new Set();
  let samples=0;
  for(let i=window;i<rows.length;i++){
   if(rows[i].date<opts.from)continue;
   samples++;
   const start=rows[i-window].close,end=rows[i].close;
   const delta=direction==='up'?end-start:start-end;
   if(delta*100>=start*threshold)dates.add(window+'|'+rows[i].date);
  }
  assert.equal(observed,samples);
  assert.equal(hits,dates.size);
  return dates;
 });
 let pairs=0;
 for(let i=0;i<expected.length;i++)for(let j=0;j<i;j++){
  const pair=review.compareConditions(i,j);
  const union=new Set([...expected[i],...expected[j]]);
  assert.equal(pair.hits,union.size);
  assert.equal(pair.sharedIntervals,expected[i].size+expected[j].size-union.size);
  assert.equal(pair.pending,pair.hits);
  assert.equal(pair.independentEvents,null);
  pairs++;
 }
 const unique=new Set(expected.flatMap(s=>[...s]));
 assert.equal(report.total.hits,unique.size);
 assert.equal(report.total.declaredEvents,null);
 assert.equal(report.independentEvents,null);
 console.log(ticker,report.rows.length,pairs,move.hits.length,unique.size,move.events.length);
}
