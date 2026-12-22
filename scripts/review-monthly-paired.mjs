import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {pairedBreaks} from '../src/analysis/phase2-monthly-reentry.mjs';
export {pairedBreaks};

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {series}=JSON.parse(readFileSync(process.argv[2],'utf8'));
 for(const ticker of ['NDX','SPX']){
  for(const [from,to] of [['2023-12-18','2026-12-17'],['2007-01-01','2023-12-17']]){
   const {warmupExcluded,results}=pairedBreaks(series[ticker].rows,{ticker,from,to});
   console.log(ticker,from,warmupExcluded,JSON.stringify(results.map(s=>[s.n,s.monthlyCorrect,s.combinedCorrect,s.onlyOther,s.onlyDeclined,s.bothDeclined,s.bothOther])));
  }
 }
}
