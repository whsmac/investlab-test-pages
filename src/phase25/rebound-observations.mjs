import {observationTiming,signalChange} from './alert-observations.mjs';
import {maturityDay,evaluate} from './records.mjs';
import {reboundTrace} from './issue-trend.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {horizons} from '../analysis/forecast-periods.mjs';

const key='investlab.25.reboundObservations.v1';
const positive=v=>Number.isFinite(v)&&v>0;
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const issue=r=>JSON.stringify([r.symbol,r.model,r.horizon,r.date,r.created]);
const identity=v=>JSON.stringify([issue(v),v.threshold]);
function valid(v){
 if(!v||!['NDX','SPX'].includes(v.symbol)||!horizons.includes(v.horizon)||
   !validDay(v.date)||!validDay(v.day)||v.day<=v.date||!v.model||typeof v.model!=='string'||
   !positive(v.threshold)||!positive(v.base)||!positive(v.close)||!stamp(v.created)||!stamp(v.checked)||
   v.checked<v.created||v.checked<v.day+'T17:00:00.000Z')return false;
 const due=maturityDay(v);
 return !!due&&v.day<due&&v.checked<due+'T17:00:00.000Z'&&
  100*(1-v.close/v.base)+4*Number.EPSILON*Math.max(100,v.threshold)>=v.threshold;
}
export function reboundObservations(store){
 const rows=JSON.parse(store.getItem(key)??'[]');
 if(!Array.isArray(rows)||!rows.every(valid)||new Set(rows.map(identity)).size!==rows.length)
  throw Error('반등 전망 알람 기록 확인 필요');
 return rows;
}
// Only the displayed issue, current close and original rule qualify. Do not
// infer a past observation from a later visit or settings change.
export function observeRebound(store,result,now=new Date()){
 if(!result.hit||!result.reboundObservation)return;
 const v={...result.reboundObservation,checked:now.toISOString()};
 if(!valid(v))return;
 const rows=reboundObservations(store);
 const first=rows.find(r=>identity(v)===identity(r));
 if(first)return first;
 store.setItem(key,JSON.stringify([...rows,v]));
 return v;
}
export function reboundOutcomes(records,receipts,history,seen){
 const byIssue=new Map(records.map(r=>[issue(r),r]));
 const outcomes=[];
 for(const v of seen){
  const r=byIssue.get(issue(v));
  if(!r||!Array.isArray(r.reboundThresholds)||!r.reboundThresholds.includes(v.threshold))continue;
  const receipt=receipts.get(r);
  const point=evaluate(r,history).find(p=>p.date===v.day);
  const match=v.base===r.values[0]&&point?.close===v.close&&reboundTrace(r,[point],v.threshold)?.count===1;
  const status=!match?'관측 근거 변경 · 보류':!receipt?'만기 대기':receipt.status!=='일치'?'만기 대조 보류':
    '만기 '+receipt.date+' · '+(receipt.close<v.base?'하락':receipt.close>v.base?'상승':'보합')+' · '+signalChange({first:v,close:receipt.close});
  outcomes.push({first:v,base:v.base,date:receipt?.date??maturityDay(r),close:receipt?.close,
   match:match&&receipt?.status==='일치',status,timing:observationTiming(v.day,v.checked)});
 }
 return outcomes;
}
