import {readFile} from 'node:fs/promises';
import {compareStressWindows,instruments,publishedFx,attachSessionCoverage} from '../src/analysis/phase2-history-stress.mjs';
const [prices,packet]=await Promise.all(process.argv.slice(2,4).map(async p=>JSON.parse(await readFile(p,'utf8'))));
const amounts=Object.fromEntries(instruments.map(k=>[k,100]));
for(const benchmark of ['NDX','SPX']){
 const runs=compareStressWindows(prices,{baseDate:'2024-08-02',months:6,benchmark,amounts,fxRows:publishedFx(packet)},[{baseDate:'2025-10-03'},{baseDate:'2026-06-04'}]);
 for(const r of await attachSessionCoverage(runs))console.log(r.schedule,benchmark,r.dates[0],r.regime.type,r.regime.worst.toFixed(2),r.rates.filter((x,i)=>x.date!==r.dates[i]).length,r.checkpoints.length,
  ...[r.pricePct,r.fxPct,r.returnPct,r.total.mdd].map(x=>x.toFixed(3)),r.total.recovered||'—');
}
