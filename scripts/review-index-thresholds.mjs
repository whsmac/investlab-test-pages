// Offline. Read the same published phase-one history as review-pattern-recurrence.
import {readFileSync} from 'node:fs';
import {reviewIndexThresholds,discoverMoves} from '../src/analysis/phase2-event-discovery.mjs';
const {series}=JSON.parse(readFileSync(process.argv[2],'utf8'));
for(const [from,to] of [['2023-12-18','2026-12-17'],['2020-12-18','2023-12-17']]){
 for(const ticker of ['NDX','SPX']){
  const {rows}=series[ticker],options={ticker,from,to};
  const moves=discoverMoves(rows,{...options,asOf:to,thresholdProfile:'initial-index-window'});
  for(const v of reviewIndexThresholds(rows,options)){
   const hits=moves.hits.filter(h=>h.window===v.window);
   if(v.n!==moves.coverage.completeWindowCounts[v.window]||v.up!==hits.filter(h=>h.direction==='up').length||v.down!==hits.filter(h=>h.direction==='down').length)throw Error('선정 건수 불일치');
   console.log(from,ticker,v.window,v.n,v.sdPct?.toFixed(3),v.threshold,v.up,v.down,v.hitRatePct?.toFixed(2),v.common3,v.common5);
  }
 }
}
