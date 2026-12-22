// Local Phase 1 input only. Split by episode start, truncate outcomes at each cutoff.
import {readFile} from 'node:fs/promises';
import {discoverPeakRebound,reviewRetestDelay} from '../src/analysis/phase2-peak-rebound.mjs';
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
for(const ticker of ['NDX','SPX','TQQQ']){
 const s=data.series[ticker];
 if(s?.status!=='ok'){console.log(JSON.stringify({ticker,status:'unavailable'}));continue;}
 for(const [from,until] of [['2024-01-01',s.last],['2000-01-01','2023-12-31']]){
  const to=s.rows.findLast(r=>r.date<=until)?.date;
  if(!to||to<from)continue;
  const d=discoverPeakRebound(s.rows,{ticker,from,to,adjusted:s.priceBasis==='split_adjusted_close'});
  for(const horizon of [5,10,20]){
   const {samples,...info}=reviewRetestDelay(d,s.rows,{horizon});
   console.log(JSON.stringify({ticker,from,to,n:samples.length,...info}));
  }
 }
}
