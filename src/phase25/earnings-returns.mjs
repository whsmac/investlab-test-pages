import {closingIntervals} from './held-alignment.mjs';

// Match calendar quarters, without presuming results were known at quarter end.
export function earningsReturns(pairs,indices){
 const market=closingIntervals(indices);
 if(!market||new Set(pairs.map(r=>r.quarter)).size!==pairs.length)return null;
 const {months,prices,asOf}=market;
 const rows=[],groups=[];
 for(const {quarter,ndx,spx} of pairs){
  if(!/^\d{4}-Q[1-4]$/.test(quarter))continue;
  const year=Number(quarter.slice(0,4)),month=Number(quarter.at(-1))*3;
  const close=m=>months.get(new Date(Date.UTC(year,m,0)).toISOString().slice(0,7));
  const start=close(month-3),end=close(month),a=prices.get(start),b=prices.get(end);
  if(!a||!b||a.block!==b.block)continue;
  const row={quarter,start,end};
  for(const [key,report] of [['ndx',ndx],['spx',spx]]){
   const value=100*(b[key]/a[key]-1);
   const label=report.margin===report.growth&&report.margin!=='보합'?'동반 '+report.margin:'혼조·보합';
   row[key]={value,label};
  }
  rows.push(row);
 }
 if(!rows.length)return null;
 for(const key of ['ndx','spx'])for(const label of ['동반 상승','동반 하락','혼조·보합']){
  const sample=rows.map(r=>r[key]).filter(r=>r.label===label);
  if(sample.length)groups.push({key,label,n:sample.length,mean:sample.reduce((s,r)=>s+r.value,0)/sample.length});
 }
 return {asOf,rows,groups};
}
