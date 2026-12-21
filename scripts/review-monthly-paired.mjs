import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {movingAverageEvents,splitEventRows} from '../src/analysis/phase2-event-discovery.mjs';
import {monthlyReentry,horizons} from '../src/analysis/phase2-monthly-reentry.mjs';

// Conditional on a monthly break. Compare two binary decline flags on identical dates.
export function pairedBreaks(rows,{ticker,from,to}){
 const data=rows.filter(r=>r.date<=to);
 const ready=new Set();
 for(const group of splitEventRows(data)){
  group.forEach(({date},i)=>{
   if(i>=200&&group[i-1].date.slice(0,7)!==date.slice(0,7))ready.add(date.slice(0,7));
  });
 }
 const first=from.slice(0,7)+'-01';
 const daily=movingAverageEvents(data,{ticker,from:first,to,asOf:to,periods:[200],confirmationWindows:[1]});
 const crossed=new Set(daily.events.filter(e=>e.direction==='down').map(e=>e.date.slice(0,7)));
 const down=monthlyReentry(data,{ticker,from,to}).filter(e=>e.direction==='down');
 const cases=down.filter(e=>ready.has(e.date.slice(0,7)));
 return {warmupExcluded:down.length-cases.length,results:horizons.map(months=>{
  let until='';
  const s={months,pending:0,overlap:0,bothDeclined:0,bothOther:0,onlyDeclined:0,onlyOther:0};
  for(const c of cases){
   const o=c.outcomes.find(x=>x.months===months);
   if(!o){s.pending++;continue;}
   if(c.known<until){s.overlap++;continue;}
   until=o.end;
   const both=crossed.has(c.date.slice(0,7));
   s[(both?'both':'only')+(o.change<0?'Declined':'Other')]++;
  }
  const n=s.bothDeclined+s.bothOther+s.onlyDeclined+s.onlyOther;
  return {...s,n,monthlyCorrect:s.bothDeclined+s.onlyDeclined,combinedCorrect:s.bothDeclined+s.onlyOther};
 })};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {series}=JSON.parse(readFileSync(process.argv[2],'utf8'));
 for(const ticker of ['NDX','SPX']){
  for(const [from,to] of [['2023-12-18','2026-12-17'],['2007-01-01','2023-12-17']]){
   const {warmupExcluded,results}=pairedBreaks(series[ticker].rows,{ticker,from,to});
   console.log(ticker,from,warmupExcluded,JSON.stringify(results.map(s=>[s.n,s.monthlyCorrect,s.combinedCorrect,s.onlyOther,s.onlyDeclined,s.bothDeclined,s.bothOther])));
  }
 }
}
