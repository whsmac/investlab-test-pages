import {readFile} from 'node:fs/promises';
import {reviewMoveReversals} from '../src/analysis/phase2-move-reversals.mjs';
import {discoverMoves,eventPeriodStart} from '../src/analysis/phase2-event-discovery.mjs';
import {linkReversalContext} from '../src/analysis/phase2-reversal-context.mjs';
const anchors=JSON.parse(await readFile(new URL('../docs/phase2/financial-shock-anchor-evidence-v2-20261215.json',import.meta.url),'utf8')).cases;
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
for(const ticker of ['NDX','SPX']){
 const s=data.series[ticker];
 if(s?.status!=='ok')continue;
 for(const from of [eventPeriodStart(s.last,36),s.first]){
  const move=discoverMoves(s.rows,{ticker,from,to:s.last,thresholdProfile:'initial-index-window'});
  for(const {direction,hits,dates,overlap,counts,cases} of reviewMoveReversals(s.rows,move,{ticker,asOf:s.last}).sides){
   console.log(JSON.stringify({ticker,from,direction,hits,dates,overlap,n:cases.length,counts,
    context:linkReversalContext(cases,anchors,s.rows).filter(c=>c.references.length),example:cases.find(c=>c.outcome==='temporary')?.date}));
  }
 }
}
