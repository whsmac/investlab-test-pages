import {laggedReaders,laggedProjection} from './lagged-history.mjs';
import {analyzeHistoricalPatterns} from '../analysis/historical-patterns.mjs';
import {proposal} from '../analysis/phase25-market-forecast.mjs';
import {scoreDirections,weightedMedian} from './tracker-model.mjs';
import {GIW_B195_RECEIPTS} from '../market/phase15-giw-local-history.mjs';
import {FRED_LOCAL_SOURCES} from '../market/phase15-fred-local-history.mjs';
import {compareLocalHistory} from '../market/phase15-local-history-compare.mjs';

// Only the separate, fixed EOD files restored by the 1.5 batch reader.
// No substitution of private report rows, estimates or daily follow-up feeds.
const editions=new Map([
 ['giw-nasdaq-b195',GIW_B195_RECEIPTS.nasdaq],
 ['giw-sox-b195',GIW_B195_RECEIPTS.sox],
 ['fred-dow-b194',FRED_LOCAL_SOURCES.dow.additionalReceipts.find(r=>r.batch==='B194')]
]);

export function sessionComparison({indices,items},chunks){
 const sessions=indices.get('NDX').map(r=>r.date);
 const peer=indices.get('SPX');
 if(sessions.length!==peer.length||!sessions.every((date,i)=>peer[i].date===date))return null;
 const date=sessions.at(-1),reads=new Map();
 for(const g of compareLocalHistory([],chunks).groups){
  const receipt=editions.get(g.key);
  if(!receipt||!g.numericEligible||g.kind!=='reported-close'||g.sourceHeld||
    g.first!==receipt.first||g.last!==receipt.last||date!==g.last||g.sourceRows!==receipt.count||
    items.get(g.id)?.rows?.length)continue;
  const rows=chunks.find(c=>c.key===g.key).rows;
  const start=sessions.indexOf(g.first);
  if(start<0||rows.length!==sessions.length-start||rows.some((r,i)=>
    r.date!==sessions[start+i]||r.value<=0||r.breakBefore||r.estimated||r.provisional||
    r.state==='revision'||r.modelEligible===false||r.historicalPointInTimeEligible===false))continue;
  const pairs=new Map();
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1],b=rows[i];
   if(Date.parse(b.date)-Date.parse(a.date)>4*86400000)continue;
   pairs.set(b.date,{date:b.date,previousDate:a.date,fields:[b.value],source:g.source,
    estimated:false,signs:[Math.sign(b.value-a.value)]});
  }
  reads.set(g.id,d=>pairs.get(d));
 }
 if(!reads.size)return null;
 const lagged=laggedReaders(chunks,sessions,items,new Date());
 const result=[];
 for(const symbol of ['NDX','SPX']){
  const rows=indices.get(symbol);
  const study=analyzeHistoricalPatterns(rows,{asOf:date,priceBasis:'index_close',window:proposal.window,horizon:proposal.horizon});
  if(!study.statistics)continue;
  const rank=extra=>scoreDirections(items,study.matches,date,true,extra);
  const base=rank(new Map()),combined=rank(reads);
  const added=combined.used.filter(r=>reads.has(r.id)).map(({id,label,source,date,previousDate,comparable})=>
    ({id,label,source,date,previousDate,comparable}));
  if(!added.length||base.groups<2)continue;
  const outcomes=study.matches.map(m=>m.futurePathPct.at(-1));
  result.push({symbol,date,added,lagged:laggedProjection(lagged,study.matches,combined,rows.at(-1).close),original:base.used.length,total:combined.used.length,
   matches:outcomes.length,changed:combined.weights.filter((w,i)=>Math.abs(w-base.weights[i])>1e-10).length,
   baselinePct:weightedMedian(outcomes,base.weights),comparisonPct:weightedMedian(outcomes,combined.weights)});
 }
 return result.length?result:null;
}
