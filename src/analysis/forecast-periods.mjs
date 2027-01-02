import {h10ReleaseFloor} from './h10-cutoff.mjs';
export const horizons=[20,60,120,240];
export const periods={20:'1개월',60:'3개월',120:'6개월',240:'1년'};
export const periodLabel=h=>periods[h]+' ('+h+'거래일)';
export const minimumCases={10:20,30:12,20:12,60:6,120:4,240:2};
export const distanceLimit={20:8,60:10,120:12};
export const similarity=distance=>100/(1+distance/10);

// Market prices only. Align each endpoint strictly before the index close.
// No backfilling missing values from later observations.
export const factors={indicator:['us10y','gold','wti'],macro:['us10y','wti','gold','usdkrw'],combined:['us10y','gold','nasdaq100','sp500'],brother:['us10y','gold','wti','usdkrw','nasdaq100','sp500']};
export function factorVector(items,id){
 if(!factors[id])return;
 const series=factors[id].map(key=>{
  const item=items.get(key);
  const rows=item?.estimated||item?.private||item?.modelEligible===false?[]:item?.rows??[];
  // The portfolio tail uses KRW=X. Never splice it onto a DEXKOUS change.
  return key==='usdkrw'?rows.filter(r=>r.source==='Federal Reserve H.10 DEXKOUS').map(r=>({...r,fxRelease:h10ReleaseFloor(r.date)})):rows;
 });
 function prior(rows,date){
  let lo=0,hi=rows.length;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if((rows[mid].fxRelease??rows[mid].date)<date)lo=mid+1;else hi=mid;
  }
  const r=rows[lo-1];
  if(!r||r.modelEligible===false||r.alternativeDefinition||r.breakBefore)return null;
  if([r.published,r.publishedAt,r.verifiedAvailableAt,r.availableAt,r.availableOn,r.known].some(d=>d&&String(d).slice(0,10)>=date))return null;
  return Date.parse(date)-Date.parse(r.date)<=7*86400000&&Number.isFinite(r.value)&&r.value>0&&!r.estimated?r:null;
 }
 return (start,end,change,observe)=>{
  const pairs=series.map(rows=>[prior(rows,start),prior(rows,end)]);
  if(pairs.some(([a,b])=>!a||!b||a.date>=b.date||a.source!==b.source))return [NaN];
  const signals=pairs.map(([a,b])=>Math.log(b.value/a.value));
  // Relative leadership, not two extra copies of the market return.
  if(id==='combined'||id==='brother'){
   const [a,b]=pairs.slice(-2);
   if(a.some((r,i)=>r.date!==b[i].date))return [NaN];
   signals.splice(-2,2,signals.at(-2)-signals.at(-1));
  }
  if(observe)pairs.forEach(([a,b],i)=>observe(factors[id][i],a,b));
  if(id==='brother')return signals.map(x=>Math.sign(x)*.04);
  if(id!=='indicator')signals.push(change);
  return signals.map(x=>x/Math.sqrt(signals.length));
 };
}
