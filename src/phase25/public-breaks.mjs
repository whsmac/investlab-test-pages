// Preserve equality of quote methods, without exposing provider metadata
// in projected rows. An expiry roll interrupts one pair, not its whole history.
const methodKeys=new WeakMap();
export function sameQuoteMethod(a,b){
 return a.basis===b.basis&&a.quoteModel===b.quoteModel&&methodKeys.get(a)===methodKeys.get(b);
}
// Futures and FX do not use the US equity holiday calendar.
export function quoteBreak(a,b){
 return b.breakBefore===true||!!a&&(
  a.expiration!==b.expiration||!sameQuoteMethod(a,b));
}

const day=r=>r.trading_date??r.date;
function breaks(rows){
 const dates=new Set(),methods=new Map(),byBasis=new Map();
 const sorted=rows.slice().sort((a,b)=>day(a).localeCompare(day(b)));
 sorted.forEach((r,i)=>{
  if(quoteBreak(sorted[i-1],r))dates.add(day(r));
  if(r.basis===undefined&&r.quoteModel===undefined)return;
  if(!byBasis.has(r.basis))byBasis.set(r.basis,new Map());
  const group=byBasis.get(r.basis);
  if(!group.has(r.quoteModel))group.set(r.quoteModel,Symbol());
  methods.set(day(r),group.get(r.quoteModel));
 });
 return {dates,methods};
}

export function publicBreaks(){
 const series=new Map();
 const yahoo='Yahoo Finance KRW=X';
 function accept(check){
  return row=>{
   if(!check(row))return false;
   if(row.mode==='MARKET_TRENDS_REVIEW_ONLY'||row.mode==='BENCHMARK_REVIEW_ONLY'){
    const symbols=row.mode==='BENCHMARK_REVIEW_ONLY'?['NDX','SPX']:['^TNX','CL=F','GC=F'];
    for(const ticker of symbols){
     series.set(ticker,breaks(row.observations.filter(r=>r.ticker===ticker)));
    }
   }else if(row.format==='PILOT_PUBLIC_HISTORY_V1'||row.format==='PILOT_RECENT_FX_V1'){
    if(!Array.isArray(row.rows))return false;
    const key=row.format==='PILOT_RECENT_FX_V1'?yahoo:'USDKRW';
    series.set(key,breaks(row.rows.filter(r=>r?.ticker==='USDKRW')));
   }
   return true;
  };
 }
 function apply(symbol,rows){
  for(const row of rows??[]){
   const key=symbol==='USDKRW'&&row.source===yahoo?yahoo:symbol;
   const saved=series.get(key);
   if(saved?.dates.has(row.date))row.breakBefore=true;
   const method=saved?.methods.get(row.date);
   if(method)methodKeys.set(row,method);
  }
 }
 return {accept,apply};
}
