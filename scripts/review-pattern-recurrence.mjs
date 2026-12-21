// Offline A-01 review. Input: the existing phase-one public-price-history.json.
import {readFileSync} from 'node:fs';
import {prepareResearchView} from '../src/analysis/pattern-research-view.mjs';
import {reviewPatternCalendar,revealPatternOutcome,reviewOutcomeRepeat} from '../src/analysis/phase2-pattern-window.mjs';

import {freezePatternSnapshot,frozenPathEpisodes,summarizeFrozenEpisodes} from '../src/analysis/phase2-pattern-tracking.mjs';

const data=JSON.parse(readFileSync(process.argv[2],'utf8'));
const searchFrom='2007-01-01',end='2026-12-17';
for(const ticker of ['NDX','SPX']){
 const s=data.series[ticker],rows=s.rows.filter(r=>r.date<=end);
 const first=rows.findIndex(r=>r.date>='2023-12-18');
 const cal=reviewPatternCalendar(rows,{ticker,start:rows[first].date,end,searchFrom});
 const results=[];
 const exits={windowsWithExit:0,above:0,below:0,within:0,returned:0,reversed:0,unresolved:0};
 const config={ticker,priceBasis:s.priceBasis,window:20,horizon:20,caseCount:20,method:'price',maProfile:'requested',lookback:20,threshold:10,distanceLimit:8,source:data.source};
 let withheld=0;
 // Fix 20 observations for the query and reserve the next 20 exclusively for review.
 for(let i=first+19;i+20<rows.length;i+=40){
  const asOf=rows[i].date;
  const input={asOf,series:{[ticker]:{...s,rows:rows.slice(0,i+1),last:asOf,count:i+1}}};
  const r=prepareResearchView(input,ticker,{method:'price',window:20,horizon:20,asOf,queryEnd:asOf,searchFrom,displayCount:20});
  const frozen=freezePatternSnapshot(r,config);
  const review=reviewOutcomeRepeat(r,revealPatternOutcome(rows,r));
  if(!review||review.count<20){withheld++;continue;}
  const path=frozenPathEpisodes(frozen,rows,{...config,asOf:rows[i+20].date});
  if(path.observationStatus!=='complete'){withheld++;continue;}
  const counts=summarizeFrozenEpisodes(path);
  if(path.episodes.length)exits.windowsWithExit++;
  for(const [key,value] of Object.entries(counts))exits[key]+=value;
  results.push(review.steps.at(-1));
 }
 const mean=f=>results.length?results.reduce((a,v)=>a+f(v),0)/results.length:null;
 console.log(JSON.stringify({ticker,start:rows[first].date,end,ordinary:cal.ordinary,
  groups:cal.groups.map(g=>[g.label,g.reference.count,g.reference.medianPct,g.medianDifferencePctPoints,g.current.count,g.current.medianPct]),
  periods:cal.periods.map(g=>[g.label,g.periods.length,g.medianPct,g.upCount]),
  eligible:results.length,exits,withheld,positive:results.filter(v=>v.value>0).length,
  aligned:results.filter(v=>Math.sign(v.value)===Math.sign(v.medianPct)).length,
  meanAbsoluteGap:mean(v=>Math.abs(v.difference)),meanDrawdown:mean(v=>v.drawdown)
 },(_,v)=>typeof v==='number'?Number(v.toFixed(4)):v));
}
