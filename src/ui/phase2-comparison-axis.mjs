// Display-only transformations; no model or account access.
export function normalizeStart(rows,periods){
 if(!rows.length||!Number.isFinite(rows[0].close)||rows[0].close<=0)throw Error('Missing start close');
 const base=rows[0].close;
 const scaled=v=>Number.isFinite(v)?100*v/base:null;
 return rows.map(r=>({date:r.date,...Object.fromEntries(['open','high','low','close'].map(k=>[k,scaled(r[k])])),...Object.fromEntries(periods.map(n=>['ma'+n,scaled(r.ma?.[n])]))}));
}
export function commonPriceBounds(series,periods){
 const values=series.flatMap(rows=>rows.flatMap(r=>[r.open,r.high,r.low,r.close,...periods.map(n=>r['ma'+n])])).filter(Number.isFinite);
 if(!values.length)return null;
 const lo=Math.min(...values),hi=Math.max(...values),pad=Math.max((hi-lo)*.05,.1);
 return [lo-pad,hi+pad];
}
export function comparisonGroup(c,features,cases,periods){
 const slice=(a,b)=>features.filter(r=>r.date>=a&&r.date<=b);
 const current=slice(c.queryStart,c.queryEnd),past=slice(c.start,c.end);
 if(!current.length||past.length!==current.length)return null;
 const peers=cases.filter(p=>p.queryStart===c.queryStart&&p.queryEnd===c.queryEnd&&p.id!==c.id);
 const normalizedCurrent=normalizeStart(current,periods),normalizedPast=normalizeStart(past,periods);
 const all=[normalizedCurrent,normalizedPast,...peers.map(p=>slice(p.start,p.end)).filter(r=>r.length===current.length).map(r=>normalizeStart(r,periods))];
 return {current,past,normalizedCurrent,normalizedPast,bounds:commonPriceBounds(all,periods)};
}
export function rawChartRows(rows,periods){
 return rows.map(r=>({date:r.date,open:r.open??null,high:r.high??null,low:r.low??null,close:r.close,...Object.fromEntries(periods.map(n=>['ma'+n,r.ma?.[n]??null]))}));
}
