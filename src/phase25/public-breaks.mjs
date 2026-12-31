// Preserve only break dates before the 1.5 readers project prices to date/close.
// Futures and FX do not use the US equity holiday calendar.
export function quoteBreak(a,b){
 return b.breakBefore===true||!!a&&(
  a.expiration!==b.expiration||a.basis!==b.basis||a.quoteModel!==b.quoteModel);
}

const day=r=>r.trading_date??r.date;
function breaks(rows){
 const dates=new Set();
 const sorted=rows.slice().sort((a,b)=>day(a).localeCompare(day(b)));
 sorted.forEach((r,i)=>{if(quoteBreak(sorted[i-1],r))dates.add(day(r));});
 return dates;
}

export function publicBreaks(){
 const dates=new Map();
 const yahoo='Yahoo Finance KRW=X';
 function accept(check){
  return row=>{
   if(!check(row))return false;
   if(row.mode==='MARKET_TRENDS_REVIEW_ONLY'||row.mode==='BENCHMARK_REVIEW_ONLY'){
    const symbols=row.mode==='BENCHMARK_REVIEW_ONLY'?['NDX','SPX']:['^TNX','CL=F','GC=F'];
    for(const ticker of symbols){
     dates.set(ticker,breaks(row.observations.filter(r=>r.ticker===ticker)));
    }
   }else if(row.format==='PILOT_PUBLIC_HISTORY_V1'||row.format==='PILOT_RECENT_FX_V1'){
    if(!Array.isArray(row.rows))return false;
    const key=row.format==='PILOT_RECENT_FX_V1'?yahoo:'USDKRW';
    dates.set(key,breaks(row.rows.filter(r=>r?.ticker==='USDKRW')));
   }
   return true;
  };
 }
 function apply(symbol,rows){
  for(const row of rows??[]){
   const key=symbol==='USDKRW'&&row.source===yahoo?yahoo:symbol;
   if(dates.get(key)?.has(row.date))row.breakBefore=true;
  }
 }
 return {accept,apply};
}
