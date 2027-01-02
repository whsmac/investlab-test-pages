import {factorArchive} from '../analysis/factor-archive.mjs';
import {shiftedArchive} from '../analysis/shifted-archive.mjs';
import {models} from '../analysis/phase25-market-forecast.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Order common-maturity errors only. Never replace the live period score.
export function windowRank(group,id){
 const row=group?.scores?.find(r=>r.id===id);
 if(!row||group.scores.length!==9||!group.n)return;
 return 1+group.scores.filter(r=>r.error<row.error||r.error===row.error&&r.hits>row.hits).length;
}

export function rankWindow(symbol,h,id,date){
 const original=factorArchive[symbol],other=shiftedArchive[symbol]?.periods.find(p=>p.h===h);
 if(!original||!other||date<original.asOf||other.asOf>=original.asOf)return;
 const base=original.periods.find(p=>p.h===h)?.comparison,shift=other.comparison;
 const a=windowRank(base,id),b=windowRank(shift,id);
 if(a&&b)return {symbol,h,model:models[id],date,asOf:original.asOf,earlier:other.asOf,a,b,n:base.n,m:shift.n,margins:holdMargins(base,shift,id)};
}

// Read only frozen fields. Older records and conflicting copies have no comparison.
export function savedWindow(issue){
 const w=issue.rankWindow;
 if(!w||w.symbol!==issue.symbol||w.model!==issue.model||w.date!==issue.date||w.h!==issue.horizon||
  !validDay(w.asOf)||!validDay(w.earlier)||w.earlier>=w.asOf||w.asOf>issue.date||
  ![w.a,w.b].every(r=>Number.isInteger(r)&&r>=1&&r<=9)||
  ![w.n,w.m].every(n=>Number.isInteger(n)&&n>0&&n<=2880/w.h))return;
 return w;
}
export const splitTop=w=>!!w&&((w.a<=3)!==(w.b<=3));
export function windowText(w){
 return '아홉 후보 모의 오차 순위 · '+w.asOf+' 종료 '+w.a+'위 ('+w.n+'건) / '+w.h/2+'거래일 앞당긴 '+w.earlier+' 종료 '+w.b+'위 ('+w.m+'건)';
}

// Both historical comparisons have overlapping dates. Never pool their samples.
export function holdMargins(base,shift,id){
 const delta=group=>{
  const row=group?.scores?.find(v=>v.id===id);
  if(!row||![row.error,group.hold].every(x=>Number.isFinite(x)&&x>=0))return;
  return Number((group.hold-row.error).toFixed(4));
 };
 const a=delta(base),b=delta(shift);
 if(Number.isFinite(a)&&Number.isFinite(b))return {base:a,shift:b};
}
export function holdEvidence(w){
 const m=w?.margins;
 if(m&&[m.base,m.shift].every(Number.isFinite))return m;
}
export function bothBetter(w){
 const m=holdEvidence(w);
 return !!m&&m.base>0&&m.shift>0;
}
export function marginText(w){
 const m=holdEvidence(w);
 if(!m)return '';
 const show=x=>x===0?'같음':Math.abs(x).toFixed(4)+'%p '+(x>0?'작음':'큼');
 return '종가 유지 대비 모의 평균 절대 오차율 · 기준 '+show(m.base)+' / 앞당긴 구간 '+show(m.shift);
}
