import {readFile} from 'node:fs/promises';
import {reviewMoveReversals,reviewReversalOverlap,compareRecentMoveHistory} from '../src/analysis/phase2-move-reversals.mjs';
import {discoverMoves,eventPeriodStart} from '../src/analysis/phase2-event-discovery.mjs';
import {linkReversalContext,reversalAnchorReview,pairAnchorReviews} from '../src/analysis/phase2-reversal-context.mjs';
const anchors=JSON.parse(await readFile(new URL('../docs/phase2/financial-shock-anchor-evidence-v2-20261215.json',import.meta.url),'utf8')).cases;
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
const paired=new Map();
if(process.argv.includes("--recent-history")&&process.argv.includes("--anchor-pairs"))throw Error("비교 방식은 하나만 선택하세요");
for(const ticker of ['NDX','SPX']){
 const s=data.series[ticker];
 if(s?.status!=='ok')continue;
 if(process.argv.includes("--recent-history")){
  console.log(JSON.stringify(compareRecentMoveHistory(s.rows,{ticker,asOf:s.last})));
  continue;
 }
 for(const [period,from] of [["36m",eventPeriodStart(s.last,36)],["full",s.first]]){
  const move=discoverMoves(s.rows,{ticker,from,to:s.last,thresholdProfile:'initial-index-window'});
  const review=reviewMoveReversals(s.rows,move,{ticker,asOf:s.last});
  if(process.argv.includes("--anchor-pairs")){
   if(!paired.has(period))paired.set(period,{});
   paired.get(period)[ticker]=reversalAnchorReview({review,rows:s.rows,first:reviewReversalOverlap(review).first},anchors,from,s.last);
   continue;
  }
  for(const {direction,hits,dates,overlap,counts,cases} of review.sides){
   console.log(JSON.stringify({ticker,from,direction,hits,dates,overlap,n:cases.length,counts,
    context:linkReversalContext(cases,anchors,s.rows).filter(c=>c.references.length),example:cases.find(c=>c.outcome==='temporary')?.date}));
  }
 }
}
if(process.argv.includes('--anchor-pairs')){
 if(!paired.size)throw Error('두 지수 자료 필요');
 for(const [period,{NDX,SPX}] of paired){
  if(!NDX||!SPX)throw Error('두 지수 자료 필요');
  const cases=pairAnchorReviews(NDX,SPX);
  console.log(JSON.stringify({period,cases,independenceVerified:false,modelEligible:false}));
 }
}
