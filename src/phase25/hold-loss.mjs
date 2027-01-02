// Both errors share the same denominator. Never classify rounded percentages.
export function holdLoss(samples){
 let count=0,longest=0,current=0,start=null,latest=null,previous=null;
 for(const {asOf,date,base,predicted,actual,status} of samples){
  if(asOf>=date||latest&&asOf<latest.date||![base,predicted,actual].every(x=>Number.isFinite(x)&&x>0))
   throw Error('만기 표본 순서·종가 확인');
  const excess=100*(Math.abs(predicted-actual)-Math.abs(base-actual))/actual;
  if(excess>0){
   if(!current)start=asOf;
   current++;
   count++;
   longest=Math.max(longest,current);
  }else{current=0;start=null;}
  previous=latest;
  latest={date,asOf,excess,status};
 }
 return {n:samples.length,count,longest,current,start,latest,previous};
}
export function lossText(g){
 return '종가 유지보다 오차가 큰 전망 '+g.count+'/'+g.n+'건 · 최장 연속 '+g.longest+'건 · 최근 연속 '+g.current+'건'+
  (g.start?' ('+g.start+' 기준 → '+g.latest.date+' 만기)':'');
}

// Positive even for the closest of three forecasts means all three lost.
// A tie with the unchanged close must not trigger an alert.
export function jointLoss(base,actual,forecasts){
 if(forecasts.length!==3||![base,actual,...forecasts].every(x=>Number.isFinite(x)&&x>0))throw Error('세 모델 전망·종가 확인');
 const hold=Math.abs(base-actual);
 const best=Math.min(...forecasts.map(p=>Math.abs(p-actual)));
 return {lost:best>hold,excess:100*(best-hold)/actual,hold:100*hold/actual};
}

// Correct sign alone can reward a move more than twice as large as observed.
export function overshoot(base,predicted,actual){
 if(![base,predicted,actual].every(x=>Number.isFinite(x)&&x>0))throw Error('전망·종가 확인');
 const same=actual!==base&&Math.sign(predicted-base)===Math.sign(actual-base);
 const gap=Math.abs(predicted-actual)-Math.abs(base-actual);
 return {lost:same&&gap>0,excess:100*gap/actual};
}
