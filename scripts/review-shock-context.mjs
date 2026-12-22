// Read-only A-01 price comparison. No substitute risk observations for missing release histories.
import {readFileSync} from 'node:fs';
import {reviewLongHistoryCases} from '../src/analysis/phase2-long-history.mjs';
const data=JSON.parse(readFileSync(process.argv[2],'utf8'));
const {cases}=JSON.parse(readFileSync('docs/phase2/financial-shock-anchor-evidence-v2-20261215.json','utf8'));
const baseDate='2026-12-17';
for(const ticker of ['NDX','SPX']){
 const packet={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker,comparisonDate:baseDate,horizon:20,thresholdPct:5,
  anchors:cases.filter(c=>c.anchor?.date&&c.anchor.date<baseDate).map(c=>({id:c.id,date:c.anchor.date})),
  rules:[{indicatorId:'I13',direction:'increasing'}],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[],records:[]}};
 const r=reviewLongHistoryCases(packet,{ticker,baseDate,rows:data.series[ticker].rows,consent:true,asOf:baseDate+'T00:00:00Z'});
 for(const n of [20,60]){
  const rows=r.shockContext.map(c=>({id:c.id,...c.prices.find(p=>p.window===n)}));
  const usable=rows.filter(x=>x.gap!==null).sort((a,b)=>a.gap-b.gap);
  console.log(ticker,n,usable.length,rows.filter(x=>x.gap===null).map(x=>x.id).join(','),JSON.stringify(usable.slice(0,2)));
 }
}
