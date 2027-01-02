export const horizons=[20,60,120,240];
export const periods={20:'1개월',60:'3개월',120:'6개월',240:'1년'};
export const periodLabel=h=>periods[h]+' ('+h+'거래일)';
export const minimumCases={10:20,30:12,20:12,60:6,120:4,240:2};
export const distanceLimit={20:8,60:10,120:12};
export const similarity=distance=>100/(1+distance/10);

// Market prices only. Align each endpoint strictly before the index close.
// No backfilling missing values from later observations.
export const factors={indicator:['us10y','gold','wti'],macro:['us10y','wti','gold'],combined:['us10y','gold','nasdaq100','sp500'],brother:['us10y','gold','wti','usdkrw']};
export function factorVector(items,id){
 if(!factors[id])return;
 const series=factors[id].map(key=>{
  const item=items.get(key);
  return item?.estimated?[]:item?.rows??[];
 });
 function prior(rows,date){
  let lo=0,hi=rows.length;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if(rows[mid].date<date)lo=mid+1;else hi=mid;
  }
  const r=rows[lo-1];
  if(!r||r.modelEligible===false||r.alternativeDefinition||r.breakBefore)return NaN;
  if([r.published,r.publishedAt,r.verifiedAvailableAt,r.availableAt,r.known].some(d=>d&&String(d).slice(0,10)>=date))return NaN;
  return Date.parse(date)-Date.parse(r.date)<=7*86400000&&r.value>0&&!r.estimated?r.value:NaN;
 }
 return (start,end,change)=>{
  const signals=series.map(rows=>Math.log(prior(rows,end)/prior(rows,start)));
  // Relative leadership, not two extra copies of the market return.
  if(id==='combined')signals.splice(2,2,signals[2]-signals[3]);
  if(id==='brother')return signals.map(x=>Math.sign(x)*.04);
  if(id!=='indicator')signals.push(change);
  return signals.map(x=>x/Math.sqrt(signals.length));
 };
}
