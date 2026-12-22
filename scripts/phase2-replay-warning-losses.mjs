// Read the existing Phase 1 public-price-history.json locally. No requests or writes.
import {readFile} from 'node:fs/promises';
import {observedWarningLosses,countObservedLosses} from '../src/analysis/phase2-warning-multihorizon.mjs';
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
for(const ticker of ['NDX','SPX']){
 const rows=data.series[ticker].rows.filter(x=>x.date>='2024-01-01'&&x.date<='2026-12-18');
 const anchors=[];
 for(let i=0;i+60<rows.length;i+=60)anchors.push(i);
 for(const horizon of [5,20,60]){
  const periods=anchors.map(i=>observedWarningLosses(rows[i].close,rows.slice(i+1,i+horizon+1).map(r=>r.close)));
  console.log(JSON.stringify({ticker,horizon,anchors:anchors.length,thresholds:countObservedLosses(periods)}));
 }
}
