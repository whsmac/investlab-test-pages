import {valuationSignals} from './session-valuation.mjs';
import {ctaDirection,futuresDirection} from './session-conditions.mjs';
// Optional owner-only sensitivity study. Only fixed public files verified by
// the existing 1.5 batch reader, never descriptive account observations.
import {forecast,currentVersions} from '../analysis/phase25-market-forecast.mjs';
import {compareLocalHistory} from '../market/phase15-local-history-compare.mjs';
import {FRED_LOCAL_SOURCES} from '../market/phase15-fred-local-history.mjs';
import {BTC_ETF_HISTORY_RECEIPT} from '../market/phase15-btc-etf-local-history.mjs';
import {farsideB174Disposition} from '../market/phase15-btc-farside-audit.mjs';

const receipts=new Map([
 ['fred-hy_spread-b194',FRED_LOCAL_SOURCES.hy_spread.additionalReceipts.find(r=>r.batch==='B194')],
 ['btc-b147',BTC_ETF_HISTORY_RECEIPT]
]);

export function riskSignals(chunks,sessions,now){
 const [start,end,date]=sessions.slice(-3);
 if(!start||!(start<end&&end<date)||Date.parse(date)-Date.parse(end)>4*86400000||
    Date.parse(end)-Date.parse(start)>4*86400000)return null;
 const signals=[];
 for(const [key,receipt] of receipts){
  const files=chunks.filter(c=>c.key===key);
  if(files.length!==1||files[0].proof!=='exact-receipt'||receipt.last!==end||
     !(Date.parse(receipt.retrievedAt)<=now.getTime()))return null;
  const [g]=compareLocalHistory([],files).groups;
  if(!g?.numericEligible||g.sourceRows!==receipt.count||g.first!==receipt.first||g.last!==end)return null;
  const [a,b]=files[0].rows.slice(-2);
  if(a.date!==start||[a,b].some(r=>r.modelEligible===false||r.private||r.breakBefore||
     r.estimated||r.provisional||r.state==='revision'||r.historicalPointInTimeEligible===false))return null;
  const credit=g.id==='hy_spread';
  if(credit?(a.value<0||b.value<0):(b.value===0||farsideB174Disposition(end)!=='not-flagged'))return null;
  signals.push({id:g.id,source:g.source,url:g.url,classification:'보고',date:end,
   previousDate:credit?start:null,description:credit?'회사채 OAS 축소':'미국 현물 BTC ETF 순유입',
   sign:Math.sign(credit?a.value-b.value:b.value)});
 }
 return signals;
}

// Bound the combined impact of the session signals to a quarter of the move.
export function sensitivity(base,path,signals){
 return path.map(close=>{
  const opposition=signals.filter(s=>s.sign===-Math.sign(close-base)).length/signals.length;
  return base+(close-base)*(1-opposition/4);
 });
}

export function sessionRisk({indices,items,model},chunks,now=new Date(),cta,reports){
 const selected=currentVersions[model]>=6?model:'sentiment';
 const symbols=['NDX','SPX'];
 const dates=symbols.map(s=>indices.get(s)?.slice(-3).map(r=>r.date));
 if(!dates[0]||!dates[0].every((d,i)=>d===dates[1]?.[i]))return null;
 const signals=riskSignals(chunks,dates[0],now);
 if(!signals)return null;
 if(currentVersions[selected]>=7){
  for(const extra of [futuresDirection(chunks,dates[0],now),ctaDirection(cta,now)])if(extra)signals.push(extra);
 }
 const prior=signals.slice();
 if(currentVersions[selected]>=7)signals.push(...valuationSignals(reports,now));
 let total;
 const results=[];
 for(const symbol of symbols){
  const rows=indices.get(symbol),f=forecast(rows,selected,items);
  const adjustment=f.coverage.adjustment;
  if(!f.estimates.length||adjustment?.reviewed!==now.toISOString().slice(0,10)||
     !(Date.parse(adjustment.availableAt)<=now.getTime()))return null;
  const ids=f.coverage.used.map(v=>v.id);
  total??=ids.length+signals.length;
  if(ids.length+signals.length!==total||new Set([...ids,...signals.map(s=>s.id)]).size!==total)return null;
  const base=rows.at(-1).close,path=f.estimates.map(r=>r.close);
  const study=f.coverage.soxStudy;
  const split=study&&Date.parse(study.evidence.checked)<=+now&&+now<Date.parse(study.expires)&&
   signals.some(s=>s.id==='sox_forward_pe')?{soxStudy:study}:{};
  results.push({symbol,date:rows.at(-1).date,base,path,...split,gapStudy:f.coverage.sensitivity?.find(r=>r.key==='sourceGaps'),prior:sensitivity(base,path,prior),adjusted:sensitivity(base,path,signals)});
 }
 return {signals,results,priorTotal:total-signals.length+prior.length,version:'v'+currentVersions[selected],total};
}
