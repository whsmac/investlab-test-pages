// Aggregate the six stored series in the owner's view only. PPI core uses
// the 1.5 alternative definition. No release-time or predictive inference.
export function inflationBreadth(held,market){
 if(!market?.months?.size)return null;
 const sources=new Set(),series=[];
 for(const family of ['cpi','ppi','pce']){
  const pair=['headline','core'].map(k=>held.filter(r=>r.id===family+'_'+k));
  if(pair.some(rows=>rows.length!==1)||pair[0][0].source!==pair[1][0].source)return null;
  for(const [r] of pair){
   if(!r.source||r.classification!=='보고'||!r.priceHistory?.length)return null;
   sources.add(r.source);
   const points=new Map(r.priceHistory.map(p=>[p.period,p]));
   if(points.size!==r.priceHistory.length)return null;
   series.push(points);
  }
 }
 const cutoff=new Date(market.asOf??[...market.months.keys()].at(-1)+'-01');
 cutoff.setUTCDate(1);
 cutoff.setUTCMonth(cutoff.getUTCMonth()-(market.asOf?12:11));
 const months=[...market.months.keys()].slice(-13);
 const results=[];
 for(const metric of ['mom','annual']){
  const counts=Array.from({length:3},()=>({up:0,down:0,mixed:0}));
  let n=0,first,last;
  for(let i=1;i<months.length;i++){
   const month=months[i],prior=months[i-1];
   if(month<cutoff.toISOString().slice(0,7))continue;
   const a=market.prices.get(market.months.get(prior)),b=market.prices.get(market.months.get(month));
   const gap=Date.parse(month+'-01')-Date.parse(prior+'-01');
   if(!a||!b||a.block!==b.block||!(gap>=28*86400000&&gap<=31*86400000))continue;
   const votes=series.map(s=>s.get(month)?.[metric]);
   if(!votes.every(v=>['상승','하락','보합'].includes(v)))continue;
   const rising=votes.filter(v=>v==='상승').length,falling=votes.filter(v=>v==='하락').length;
   const group=counts[rising>3?0:falling>3?1:2];
   group[b.ndx>a.ndx&&b.spx>a.spx?'up':b.ndx<a.ndx&&b.spx<a.spx?'down':'mixed']++;
   first??=month;last=month;n++;
  }
  if(n)results.push({metric,first,last,n,counts});
 }
 return results.length?{sources:[...sources],results}:null;
}
