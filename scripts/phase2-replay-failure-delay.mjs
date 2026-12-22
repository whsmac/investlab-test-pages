// Supply the same local Phase 1 history as phase2-replay-peak-approaches.
import {readFile} from 'node:fs/promises';
import {discoverPeakRebound,reviewFailureDelay} from '../src/analysis/phase2-peak-rebound.mjs';
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
const summary=events=>({count:events.length,meanMovePct:events.length?
 Number((events.reduce((a,e)=>a+e.movePct,0)/events.length).toFixed(2)):null});
for(const ticker of ['NDX','SPX','TQQQ']){
 const s=data.series[ticker];
 if(s?.status!=='ok'){console.log(JSON.stringify({ticker,status:'unavailable'}));continue;}
 for(const [from,until] of [['2024-01-01',s.last],['2000-01-01','2023-12-31']]){
  const to=s.rows.findLast(r=>r.date<=until)?.date;
  if(!to||to<from){console.log(JSON.stringify({ticker,from,status:'unavailable'}));continue;}
  const d=discoverPeakRebound(s.rows,{ticker,from,to,adjusted:s.priceBasis==='split_adjusted_close'});
  const {periods,...base}=reviewFailureDelay(d,s.rows);
  console.log(JSON.stringify({ticker,from,to,...base,periods:periods.map(x=>({...x,
   broken:summary(x.broken),recovered:summary(x.recovered)}))}));
 }
}
