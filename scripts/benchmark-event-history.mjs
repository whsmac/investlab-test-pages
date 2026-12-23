// Offline only. Feed research/history.json via stdin. Emit counts and durations only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {trackerPathGroups} from '../src/ui/pilot-tracker-chart.mjs';
import {displayEventMovingAverages,discoverMoves,EVENT_MAS,EVENT_WINDOWS} from '../src/analysis/phase2-event-discovery.mjs';
import {createMoveReview} from '../src/analysis/phase2-move-review-groups.mjs';

const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
for(const ticker of ['NDX','SPX']){
 const rows=data.series[ticker].rows;
 assert.equal(rows.length,5032);
 const opts={ticker,from:rows[0].date,to:rows.at(-1).date,windows:EVENT_WINDOWS,thresholds:[3,5],direction:'both'};
 const times=[];
 let result;
 for(let run=0;run<4;run++){
  const start=performance.now();
  const series=displayEventMovingAverages(rows,EVENT_MAS);
  const move=discoverMoves(rows,opts);
  const review=createMoveReview([{...opts,move}]);
  const report=review.report();
  const measured=performance.now();
  const paths=[240,960].map(width=>({width,path:trackerPathGroups(series,'close',width)}));
  const finish=performance.now();
  if(run)times.push({prepareMs:measured-start,pathsMs:finish-measured});
  assert.equal(report.total.hits,review.items.length);
  assert.equal(report.total.pending,review.items.length);
  assert.equal(series.length,rows.length);
  assert.equal(report.rows.reduce((n,x)=>n+x.hits,0),move.hits.length);
  for(const {width,path} of paths){
   const indices=path.groups.flat();
   assert.ok(indices.length<=4*width&&indices.length<rows.length);
   assert.ok(indices.every((v,i)=>!i||v>indices[i-1]));
   const retained=new Set(indices),buckets=Array.from({length:width},()=>[]);
   rows.forEach((r,i)=>buckets[Math.floor(i*width/rows.length)].push(i));
   for(const ids of buckets){
    const values=ids.map(i=>rows[i].close);
    for(const id of [ids[0],ids.at(-1),ids[values.indexOf(Math.min(...values))],ids[values.indexOf(Math.max(...values))]])assert.ok(retained.has(id));
   }
  }
  const counts={ticker,observations:rows.length,hits:move.hits.length,intervals:review.items.length,
   paths:paths.map(({width,path})=>[width,path.rendered])};
  if(result)assert.deepEqual(counts,result);
  result=counts;
 }
 const median=key=>Number(times.map(x=>x[key]).sort((a,b)=>a-b)[1].toFixed(2));
 console.log(JSON.stringify({...result,prepareMs:median('prepareMs'),pathsMs:median('pathsMs')}));
}
