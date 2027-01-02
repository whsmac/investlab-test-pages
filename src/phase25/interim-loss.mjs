// Return relative to issue close, not peak-to-trough drawdown. Exclude maturity.
export function interimLow(base,rows){
 if(!(Number.isFinite(base)&&base>0)||!rows.length)return null;
 let low=null;
 for(const {date,close} of rows){
  if(!(Number.isFinite(close)&&close>0))throw Error('중간 종가 확인');
  if(!low||close<low.close)low={date,close};
 }
 return {...low,loss:Math.max(0,100*(base-low.close)/base)};
}

export function recoveredSummary(samples){
 let hits=0,dipped=0,worst=null;
 for(const {asOf,date,base,predicted,actual,low} of samples){
  if(!low||predicted<=base||actual<=base)continue;
  hits++;
  if(!low.loss)continue;
  dipped++;
  if(!worst||low.loss>worst.loss)worst={asOf,date,day:low.date,loss:low.loss,gain:100*(actual-base)/base};
 }
 return {hits,dipped,worst};
}

export function recoveredText({hits,dipped,worst}){
 return '상승 적중 '+hits+'건 중 만기 전 기준 종가 미만 '+dipped+'건'+
  (worst?' · 최대 하락 사례 '+worst.asOf+' 기준 → '+worst.day+' 저점 −'+worst.loss.toFixed(2)+'% → '+worst.date+' 만기 +'+worst.gain.toFixed(2)+'%':'');
}
