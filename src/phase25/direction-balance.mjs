// Score both market directions equally. A flat prediction misses either move.
export function directionBalance({up,down,upHits,downHits}){
 if(!up||!down)return null;
 return 50*(upHits/up+downHits/down);
}
export function balanceLabel(group){
 const value=directionBalance(group);
 if(value===null)return '상승·하락 양쪽 표본이 모일 때까지 균형 적중률 보류';
 return '상승 적중 '+group.upHits+'/'+group.up+' · 상승·하락 적중률 평균 '+value.toFixed(1)+'% (보합 제외)'+
  (Math.min(group.up,group.down)<5?' · 한쪽 표본 5건 미만, 판단 보류':'');
}
export function holdComparison(g){
 return '종가 유지보다 오차가 작은 구간 '+g.better+'/'+g.n+' · 같음 '+g.tied+' · 큼 '+(g.n-g.better-g.tied);
}

// Keep only the dates and errors. Both forecasts use the same observed close.
export function worstMiss(current,asOf,date,base,predicted,actual){
 const error=100*Math.abs(predicted/actual-1);
 if(current&&current.error>=error)return current;
 return {asOf,date,error,hold:100*Math.abs(base/actual-1)};
}
export function worstLabel(worst){
 return '최대 절대 오차율 '+worst.error.toFixed(2)+'% · 같은 구간 종가 유지 '+worst.hold.toFixed(2)+'% · '+worst.asOf+' → '+worst.date;
}
