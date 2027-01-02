import {startStudy} from '../analysis/start-study.mjs';
import {models} from '../analysis/phase25-market-forecast.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Freeze counts of schedules, never sum overlapping forecast outcomes.
export function freezeStartRisk(symbol,h,model,date){
 const rows=startStudy[symbol]?.[h];
 if(!rows||model!==models.consensus||!validDay(date)||date<startStudy.asOf)return;
 const eligible=rows.filter(r=>r.falls>0&&r.n>r.falls);
 return {symbol,h,date,asOf:startStudy.asOf,eligible:eligible.length,
  weaker:eligible.filter(r=>r.fallError>r.fallHold).length,
  zero:eligible.filter(r=>!r.fallHits).length};
}
export function issuedStartRisk(r){
 const v=r?.startRisk;
 if(!v||r.model!==models.consensus||v.symbol!==r.symbol||v.date!==r.date||v.h!==r.horizon||
    !validDay(v.asOf)||v.asOf>r.date||![20,60,120,240].includes(v.h)||
    !Number.isInteger(v.eligible)||v.eligible<1||v.eligible>v.h/20||
    ![v.weaker,v.zero].every(n=>Number.isInteger(n)&&n>=0&&n<=v.eligible))return;
 return v;
}
export function startWarning(r){
 const v=issuedStartRisk(r);
 return !!v&&v.eligible===v.h/20&&v.weaker===v.eligible&&r.values.at(-1)>=r.values[0];
}
export function startText(r){
 const v=issuedStartRisk(r);
 return v?v.asOf+' 기준 v3 모의 · 하락 시 종가 유지보다 평균 오차가 큰 시작점 '+v.weaker+'/'+v.eligible+'개 · 하락 적중 0건인 시작점 '+v.zero+'개 · 기간 중복으로 합산 제외':'';
}
