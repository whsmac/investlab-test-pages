// Use the same frozen origin for market and estimated returns.
export function downside(samples){
 let predictedDown=0,flatMiss=0,riseMiss=0,hit=0,worst=null;
 for(const {base,predicted,actual,asOf,date} of samples){
  if(![base,predicted,actual].every(v=>Number.isFinite(v)&&v>0))throw Error('기준·전망·만기 종가 확인');
  if(predicted<base)predictedDown++;
  if(actual>=base)continue;
  if(predicted<base){hit++;continue;}
  if(predicted===base)flatMiss++;else riseMiss++;
  const drop=100*(base-actual)/base;
  if(!worst||drop>worst.drop)worst={asOf,date,drop,forecast:100*(predicted-base)/base};
 }
 return {predictedDown,flatMiss,riseMiss,hit,worst};
}
export function missedText({flatMiss,riseMiss,worst}){
 return '놓친 하락 중 상승 예상 '+riseMiss+'건 · 보합 예상 '+flatMiss+'건'+
  (worst?' · 가장 큰 하락 '+worst.asOf+' → '+worst.date+' · 전망 +'+worst.forecast.toFixed(2)+'% / 실제 −'+worst.drop.toFixed(2)+'%':'');
}
