import {readFile} from 'node:fs/promises';
import {historyStress,instruments} from '../src/analysis/phase2-history-stress.mjs';
const history=JSON.parse(await readFile(process.argv[2],'utf8'));
for(const [baseDate,months] of [['2026-09-17',3],['2026-06-17',6],['2025-12-17',12],['2024-12-16',24],['2024-08-02',6],['2022-01-03',12]]){
 const amounts=Object.fromEntries(instruments.filter(k=>k!=='BITU'||baseDate>'2024-04-02').map(k=>[k,100]));
 for(const benchmark of ['NDX','SPX']){
  const {dates,total}=historyStress(history,{baseDate,months,amounts,benchmark});
  console.log(baseDate,months,benchmark,dates.length,dates.at(-1),[100*total.price/total.start,total.mdd,total.volatility,total.correlation].map(x=>x.toFixed(3)).join(' '),total.trough,total.recovered||'—');
 }
}
