// Local replay only. No collection, file writes or source verification.
import {patternSearchFrom} from '../src/analysis/phase2-pattern-window.mjs';
import {readFile} from 'node:fs/promises';
import {prepareResearchView} from '../src/analysis/pattern-research-view.mjs';
import {summarizeEpisodeResolution,freezePatternSnapshot,frozenPathEpisodes,reviewFrozenPatternPath} from '../src/analysis/phase2-pattern-tracking.mjs';
import {reviewDeviationCalendar} from '../src/analysis/phase2-deviation-calendar.mjs';
const resolution=process.argv[3]==='--resolution';
const calendar=!resolution&&process.argv[3]?JSON.parse(await readFile(process.argv[3],'utf8')):null;
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
for(const ticker of ['NDX','SPX']){
 const {rows,priceBasis}=data.series[ticker];
 const cfg={ticker,priceBasis,window:20,horizon:20,caseCount:5,method:'price',maProfile:'requested',lookback:20,threshold:10,distanceLimit:8,source:data.source};
 const blocks=[];
 const totals={ticker,windows:0,insufficient:0,above:0,below:0,outcomes:{}};
 // Reserve the final 20 observations of each block for comparison only.
 for(let end=rows.length-1;end>=40&&rows[end-20].date>='2024-01-01';end-=20){
  const prior=rows.slice(0,end-19),asOf=prior.at(-1).date;
  const input={asOf,series:{[ticker]:{status:'ok',priceBasis,rows:prior}}};
  const r=prepareResearchView(input,ticker,{...cfg,queryEnd:asOf,displayCount:cfg.caseCount,searchFrom:patternSearchFrom(asOf,cfg.lookback)});
  if(!r.statistics){totals.insufficient++;continue;}
  const baseline=freezePatternSnapshot(r,cfg);
  const observed=rows.slice(0,end+1),options={ticker,priceBasis,source:data.source,asOf:rows[end].date};
  if(calendar){
   blocks.push(reviewFrozenPatternPath(baseline,observed,options));
   totals.windows++;
   continue;
  }
  const review=frozenPathEpisodes(baseline,observed,options);
  totals.windows++;
  if(resolution)blocks.push(review);
  for(const e of review.episodes){
   totals[e.direction]++;
   totals.outcomes[e.endReason]=(totals.outcomes[e.endReason]??0)+1;
  }
 }
 if(resolution)totals.resolution=summarizeEpisodeResolution(blocks);
 console.log(JSON.stringify(calendar?{ticker,windows:totals.windows,insufficient:totals.insufficient,
  comparison:reviewDeviationCalendar(blocks,calendar)}:totals));
}
