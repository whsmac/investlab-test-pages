// Descriptive threshold only. Never feeds the forecast or its ranking.
export const dipLimit=5;
export function leaderDip(base,predicted,low,actual){
 if(!low||predicted<base||!(base>0&&low.close>0&&actual>0))return;
 return {breach:low.close<=base*(1-dipLimit/100),down:actual<base};
}
export function dipCounts(){
 return {n:0,breach:0,down:0,caught:0};
}
export function countDip(g,event){
 if(!event)return;
 g.n++;
 g.breach+=Number(event.breach);
 g.down+=Number(event.down);
 g.caught+=Number(event.breach&&event.down);
}
export function dipLabel(g){
 return '상승·보합 전망 '+g.n+'건 중 만기 전 '+dipLimit+'% 이상 하락 '+g.breach+'건 · 이 중 만기 기준가 회복 '+(g.breach-g.caught)+'건 · 만기 하락 '+g.down+'건 중 사전 도달 '+g.caught+'건';
}

// Only pre-maturity points. An observed alert may be later than the first dip.
export function recoveryPath(base,points){
 const start=points.findIndex(p=>p.close<=base*(1-dipLimit/100));
 if(start<0)return;
 const index=points.findIndex((p,i)=>i>start&&p.close>=base);
 const first=points[start].date;
 if(index<0)return {first};
 return {first,recovered:points[index].date,sessions:index-start};
}

// Unlike the 5% leader alert, compare every intermediate close with the
// original issue price. The caller excludes both the base and the maturity.
export function baselinePath(base,points){
 let firstBelow=null,firstRecovery=null,firstRelapse=null,belowDays=0;
 for(const {date,close} of points){
  if(close<base){
   belowDays++;
   firstBelow??=date;
   if(firstRecovery)firstRelapse??=date;
  }else if(firstBelow)firstRecovery??=date;
 }
 return {firstBelow,firstRecovery,firstRelapse,belowDays};
}
