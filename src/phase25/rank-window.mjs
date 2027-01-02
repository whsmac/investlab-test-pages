import {priorArchive} from '../analysis/prior-archive.mjs';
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

// Pool disjoint maturities only. The source means were rounded to four
// decimals, so this is an estimated rank, not a live selection score.
export function fallMean(a,b,x,y){
 const total=a+b;
 if(!total||![a,b].every(n=>Number.isInteger(n)&&n>=0)||
    a&&!(Number.isFinite(x)&&x>=0)||b&&!(Number.isFinite(y)&&y>=0))return;
 return Number((((a?a*x:0)+(b?b*y:0))/total).toFixed(4));
}
export function pooledStudy(symbol,h){
 const base=factorArchive[symbol],prior=priorArchive[symbol]?.periods.find(p=>p.h===h);
 const a=prior?.comparison,b=base?.periods.find(p=>p.h===h)?.comparison;
 if(!a?.n||!b?.n||prior.asOf!==base.from||a.scores.length!==9||b.scores.length!==9)return;
 const n=a.n+b.n;
 const mean=(x,y)=>Number(((x*a.n+y*b.n)/n).toFixed(4));
 const scores=a.scores.map(r=>{
  const t=b.scores.find(v=>v.id===r.id);
  return {id:r.id,error:mean(r.error,t.error),hits:r.hits+t.hits,fallHits:r.fallHits+t.fallHits,fallError:fallMean(a.falls,b.falls,r.fallError,t.fallError)};
 }).sort((x,y)=>x.error-y.error||y.hits-x.hits);
 return {n,hold:mean(a.hold,b.hold),falls:a.falls+b.falls,fallHold:fallMean(a.falls,b.falls,a.fallHold,b.fallHold),scores};
}

export function rankWindow(symbol,h,id,date){
 const original=factorArchive[symbol],other=shiftedArchive[symbol]?.periods.find(p=>p.h===h);
 if(!original||!other||date<original.asOf||other.asOf>=original.asOf)return;
 const base=original.periods.find(p=>p.h===h)?.comparison,shift=other.comparison;
 const a=windowRank(base,id),b=windowRank(shift,id);
 const prior=priorArchive[symbol]?.periods.find(p=>p.h===h);
 const stats=prior?.comparison,rank=windowRank(stats,id);
 const record=(sample)=>({falls:sample.falls,hits:sample.scores.find(r=>r.id===id).fallHits});
 const combined=pooledStudy(symbol,h);
 const score=combined?.scores.find(r=>r.id===id);
 const pooled=score?{rank:windowRank(combined,id),error:score.error,hits:score.hits,hold:combined.hold,fallError:score.fallError,fallHold:combined.fallHold}:undefined;
 const history=rank&&prior.asOf===original.from?{pooled,from:prior.from,boundary:prior.asOf,rank,n:stats.n,
  past:record(stats),recent:record(base)}:undefined;
 if(a&&b)return {history,symbol,h,model:models[id],date,asOf:original.asOf,earlier:other.asOf,a,b,n:base.n,m:shift.n,margins:holdMargins(base,shift,id)};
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
// The shifted study overlaps both windows and is never included here.
export function separateHistory(w){
 const x=w?.history;
 if(!x||!validDay(x.from)||!validDay(x.boundary)||x.from>=x.boundary||x.boundary>=w.earlier||
    !Number.isInteger(x.rank)||x.rank<1||x.rank>9||!Number.isInteger(x.n)||x.n<1||x.n>2880/w.h)return;
 const valid=(v,n)=>Number.isInteger(v?.falls)&&Number.isInteger(v.hits)&&v.hits>=0&&v.hits<=v.falls&&v.falls<=n;
 if(!valid(x.past,x.n)||!valid(x.recent,w.n))return;
 return {hits:x.past.hits+x.recent.hits,falls:x.past.falls+x.recent.falls,n:x.n+w.n};
}
export function disjointText(w){
 if(!separateHistory(w))return '';
 return '비중복 모의 오차 순위 · 이전 '+w.history.rank+'위 → 기준 '+w.a+'위';
}
export function frozenPool(w){
 const summary=separateHistory(w),p=w?.history?.pooled;
 if(!summary||!p||!Number.isInteger(p.rank)||p.rank<1||p.rank>9||
    !Number.isInteger(p.hits)||p.hits<summary.hits||p.hits>summary.n-summary.falls+summary.hits||
    ![p.error,p.hold].every(v=>Number.isFinite(v)&&v>=0))return;
 return p;
}
export function fallComparison(w){
 const p=frozenPool(w),r=separateHistory(w);
 if(!p||!r.falls||![p.fallError,p.fallHold].every(v=>Number.isFinite(v)&&v>=0))return;
 // A subset cannot account for more error than the entire sample.
 const possible=(part,all)=>(part-.0002)*r.falls<=(all+.0002)*r.n;
 if(!possible(p.fallError,p.error)||!possible(p.fallHold,p.hold))return;
 return {n:r.falls,error:p.fallError,hold:p.fallHold,reverse:p.error<p.hold&&p.fallError>p.fallHold};
}
// Keep exact direction (including flat closes) within each realized group.
// Compute the equal-weight comparison only when both groups are observed.
export function directionSplit({n,hits,falls,fallHits}){
 if(![n,hits,falls,fallHits].every(Number.isSafeInteger)||falls<=0||falls>=n||
    fallHits<0||fallHits>falls||hits<fallHits||hits-fallHits>n-falls)return;
 const other=n-falls,correct=hits-fallHits;
 return {other,correct,rate:50*(fallHits/falls+correct/other)};
}
export function splitLabel(sample){
 const v=directionSplit(sample);
 return v?'하락 적중 '+sample.fallHits+'/'+sample.falls+'건 · 상승·보합 정확한 방향 적중 '+v.correct+'/'+v.other+'건 · 두 구간 동일 비중 '+v.rate.toFixed(1)+'%':'';
}
export function frozenSplit(w){
 const p=frozenPool(w),r=separateHistory(w);
 return p?splitLabel({n:r.n,falls:r.falls,hits:p.hits,fallHits:r.hits}):'';
}
export function pooledText(w){
 const p=frozenPool(w);
 const down=fallComparison(w),split=frozenSplit(w);
 return p?'비중복 모의 오차 '+p.rank+'위 · 추정 평균 '+p.error+'% / 종가 유지 '+p.hold+'% · 방향 적중 '+p.hits+'/'+(w.n+w.history.n)+'건'+(down?' · 하락 '+down.n+'건 오차 '+down.error+'% / 종가 유지 '+down.hold+'%':'')+(split?' · '+split:''):'';
}
export function missedAll(w){
 const r=separateHistory(w);
 return !!r&&r.falls>0&&r.hits===0;
}
export function fallRecord(w){
 const r=separateHistory(w);
 if(!r)return '';
 return '비중복 모의 '+r.n+'건 · '+(r.falls?'하락 적중 '+r.hits+'/'+r.falls+'건':'하락 표본 없음');
}
export function windowText(w){
 return '아홉 후보 모의 오차 순위 · '+w.asOf+' 종료 '+w.a+'위 ('+w.n+'건) / '+w.h/2+'거래일 앞당긴 '+w.earlier+' 종료 '+w.b+'위 ('+w.m+'건)'+(separateHistory(w)?' · '+w.history.boundary+' 종료 이전 구간 '+w.history.rank+'위 · '+fallRecord(w)+(pooledText(w)?' · '+pooledText(w):''):'');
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
