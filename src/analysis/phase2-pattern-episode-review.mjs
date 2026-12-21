// A second descriptive cohort. Never modify the frozen original or fill vacancies.
import {discoverPeakRebound} from './phase2-peak-rebound.mjs';
import {reviewOutcomeRepeat,revealPatternOutcome} from './phase2-pattern-window.mjs';
import {buildTechnicalFeatures,compareTechnicalPatterns} from './technical-patterns.mjs';

export function separatePatternEpisodes(rows,ticker,result,searchFrom){
 if(!['NDX','SPX'].includes(ticker)||!result.matches.length)return null;
 const past=rows.filter(r=>r.date>=searchFrom&&r.date<result.queryStart);
 if(!past.length)throw Error('과거 비교 구간 미확보');
 const {episodes}=discoverPeakRebound(past,{ticker,from:searchFrom,to:past.at(-1).date});
 const used=new Set(),matches=[],excluded=[];
 for(const m of [...result.matches].sort((a,b)=>a.rank-b.rank)){
  if(m.start<searchFrom||m.outcomeEnd>=result.queryStart)throw Error('비교 시점 오류');
  const touched=episodes.filter(e=>e.startDate<=m.outcomeEnd&&e.observedThrough>=m.start);
  if(touched.some(e=>used.has(e.id))){excluded.push(m.rank);continue;}
  matches.push(m);
  for(const e of touched)used.add(e.id);
 }
 return {matches,excluded,episodesUsed:used.size,independenceVerified:false};
}

export function reviewPatternBlocks(rows,{ticker,from,to,searchFrom='2007-01-01',distance=8}){
 if(!['NDX','SPX'].includes(ticker)||!(searchFrom>= '2000-01-01'&&searchFrom<=from&&from<=to))throw Error('반복 연구 범위 오류');
 const data=rows.filter(r=>r.date>=searchFrom&&r.date<=to);
 const first=data.findIndex(r=>r.date>=from);
 const outcomes=[],skipped={history:0,queryGap:0,insufficient:0,followGap:0};
 const features=buildTechnicalFeatures(data,{includeVolume:false});
 let blocks=0;
 for(let start=first;start>=0&&start+39<data.length;start+=40){
  blocks++;
  const end=start+19,asOf=data[end].date;
  const r=compareTechnicalPatterns(features.slice(0,end+1),{asOf,queryEnd:asOf,searchFrom,
   priceBasis:'index_close',window:20,horizon:20,method:'price',minMatches:20,maxMatches:20,maxDistancePct:distance});
  if(r.status==='MISSING_QUERY_SESSIONS'){skipped.queryGap++;continue;}
  if(r.status==='INSUFFICIENT_HISTORY'){skipped.history++;continue;}
  if(!r.statistics){skipped.insufficient++;continue;}
  const distinct=separatePatternEpisodes(data,ticker,r,searchFrom);
  // Freeze both historical samples before opening the held-out actual path.
  const actual=revealPatternOutcome(data,r);
  if(!actual){skipped.followGap++;continue;}
  const last=reviewOutcomeRepeat(r,actual).steps.at(-1);
  const strict=distinct.matches.length===20;
  outcomes.push({asOf,through:last.date,actual:last.value,median:last.medianPct,drawdown:last.drawdown,
   gap:last.difference,removed:distinct.excluded.length,strict,overlap:r.selectionAudit.overlap});
 }
 return {ticker,from,to,distance,blocks,skipped,outcomes,tail:first<0?0:(data.length-first)%40,
  modelEligible:false,firstAvailableVerified:false};
}
