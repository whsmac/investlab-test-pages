// Reuse the existing phase-one file offline. No raw series or case dates in output.
import {readFileSync} from 'node:fs';
import {reviewPatternBlocks} from '../src/analysis/phase2-pattern-episode-review.mjs';
const {series}=JSON.parse(readFileSync(process.argv[2],'utf8'));
for(const ticker of ['NDX','SPX']){
 for(const [from,to] of [['2023-12-18','2026-12-17'],['2012-01-01','2023-12-17']]){
  for(const distance of [2,4,8,12]){
   const {blocks,skipped,tail,outcomes:a}=reviewPatternBlocks(series[ticker].rows,{ticker,from,to,distance});
   const mean=f=>a.length?Number((a.reduce((s,r)=>s+f(r),0)/a.length).toFixed(3)):null;
   const count=f=>a.filter(f).length;
   console.log(JSON.stringify({ticker,from,distance,blocks,skipped,tail,n:a.length,
    strict:count(r=>r.strict),removed:a.reduce((n,r)=>n+r.removed,0),overlap:a.reduce((n,r)=>n+r.overlap,0),
    aligned:count(r=>Math.sign(r.actual)===Math.sign(r.median)),positive:count(r=>r.actual>0),
    mae:mean(r=>Math.abs(r.gap)),flatMAE:mean(r=>Math.abs(r.actual)),drawdown:mean(r=>r.drawdown)}));
  }
 }
}
