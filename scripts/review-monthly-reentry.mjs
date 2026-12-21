import {readFileSync} from 'node:fs';
import {monthlyReentry,scoreMonthly,horizons} from '../src/analysis/phase2-monthly-reentry.mjs';
const {series}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const periods=[
 ['recent','2023-12-18','2026-12-17'],
 ['earlier','2007-01-01','2023-12-17'],
 ['financial','2007-01-01','2009-12-31'],
 ['Q4','2018-10-01','2018-12-31'],
 ['shock','2020-01-01','2020-12-31'],
 ['tightening','2022-01-01','2022-12-31'],
 ['expansion','2013-01-01','2017-12-31']
];
for(const ticker of ['NDX','SPX']){
 for(const [name,from,to] of periods){
  const asOf=name==='earlier'?to:'2026-12-17';
  const cases=monthlyReentry(series[ticker].rows,{ticker,from,to,asOf});
  const scores=horizons.map(n=>{
   const {hits,eligible,rising,down,reentered,pending,overlap}=scoreMonthly(cases,n);
   return [eligible,hits,rising,down,reentered,pending,overlap];
  });
  const recovery=cases.filter(c=>c.direction==='down').map(c=>c.recovery?.months??null);
  console.log(ticker,name,JSON.stringify({scores,recovery}));
 }
}
