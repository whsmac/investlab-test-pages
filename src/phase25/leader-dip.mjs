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
