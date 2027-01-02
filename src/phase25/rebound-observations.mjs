import {issuedRank} from './period-rank.mjs';
import {dipLimit,recoveryPath} from './leader-dip.mjs';
import {observationTiming,signalChange} from './alert-observations.mjs';
import {maturityDay,evaluate} from './records.mjs';
import {reboundTrace} from './issue-trend.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {horizons} from '../analysis/forecast-periods.mjs';

const reboundKey='investlab.25.reboundObservations.v1';
const dipKey='investlab.25.leaderDipObservations.v1';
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
export const reboundObservations=store=>read(store,reboundKey);
export const dipObservations=store=>read(store,dipKey);
function read(store,key){
 const rows=JSON.parse(store.getItem(key)??'[]');
 if(!Array.isArray(rows)||!rows.every(valid)||new Set(rows.map(identity)).size!==rows.length)
  throw Error('하락 알람 기록 확인 필요');
 return rows;
}
// Only the displayed issue, current close and original rule qualify. Do not
// infer a past observation from a later visit or settings change.
export function observeRebound(store,result,now=new Date()){
 return save(store,result.hit&&result.reboundObservation,now,reboundKey);
}
export function observeDip(store,result,now=new Date()){
 return save(store,result.hit&&result.dipObservation,now,dipKey);
}
function save(store,observation,now,key){
 if(!observation)return;
 const v={...observation,checked:now.toISOString()};
 if(!valid(v))return;
 const rows=read(store,key);
 const first=rows.find(r=>identity(v)===identity(r));
 if(first)return first;
 store.setItem(key,JSON.stringify([...rows,v]));
 return v;
}
// Only a dip actually observed on this device can trigger a return alert.
// A recovery already reported before a delayed check cannot be a new alert.
function observedRecovery(r,points,v){
 if(issuedRank(r)?.rank!==1||r.values.at(-1)<r.values[0]||v.threshold!==dipLimit||v.base!==r.values[0])return;
 const start=points.findIndex(p=>p.date===v.day&&p.close===v.close);
 if(start<0)return;
 return recoveryPath(v.base,points.slice(start).filter(p=>p.i<r.horizon));
}

export function recoveryAlert(condition,history,records,seen,now){
 const latest=history?.at(-1),stamp=now.toISOString();
 const pending={hit:false,reason:'기기에서 먼저 확인한 1위 하락 알람과 만기 전 첫 기준가 회복 종가 대기'};
 if(!latest||stamp<latest.date+'T17:00:00.000Z')return pending;
 const byIssue=new Map(records.map(r=>[issue(r),r]));
 for(const v of [...seen].sort((a,b)=>b.date.localeCompare(a.date))){
  if(v.symbol!==condition.symbol||v.horizon!==condition.horizon||v.checked>=latest.date+'T17:00:00.000Z')continue;
  const r=byIssue.get(issue(v));
  if(!r||stamp>=maturityDay(r)+'T17:00:00.000Z')continue;
  const path=observedRecovery(r,evaluate(r,history),v);
  if(path?.recovered!==latest.date)continue;
  return {hit:true,issueDate:r.date,focusModel:r.model,reason:r.date+' 발행 당시 1위 '+r.model+' · 기준 '+v.base.toFixed(2)+
   ' · 기기에서 확인한 '+v.day+' 종가 '+v.close.toFixed(2)+' → '+path.sessions+'거래일 뒤 '+latest.date+
   ' Yahoo Finance 보고 종가 '+latest.close.toFixed(2)+' · 만기 성과 제외'};
 }
 return pending;
}

export const reboundOutcomes=(...args)=>outcomesFor(false,...args);
export const dipOutcomes=(...args)=>outcomesFor(true,...args);
function outcomesFor(dip,records,receipts,history,seen){
 const byIssue=new Map(records.map(r=>[issue(r),r]));
 const outcomes=[];
 for(const v of seen){
  const r=byIssue.get(issue(v));
  if(!r)continue;
  if(dip){
   if(issuedRank(r)?.rank!==1||r.values.at(-1)<r.values[0]||v.threshold!==dipLimit)continue;
  }else if(!Array.isArray(r.reboundThresholds)||!r.reboundThresholds.includes(v.threshold))continue;
  const receipt=receipts.get(r);
  const points=evaluate(r,history);
  const point=points.find(p=>p.date===v.day);
  const recovery=dip&&observedRecovery(r,points,v);
  const match=v.base===r.values[0]&&point?.close===v.close&&(dip?v.close<=v.base*(1-dipLimit/100):reboundTrace(r,[point],v.threshold)?.count===1);
  const status=!match?'관측 근거 변경 · 보류':!receipt?'만기 대기':receipt.status!=='일치'?'만기 대조 보류':
    '만기 '+receipt.date+' · '+(receipt.close<v.base?'하락':receipt.close>v.base?'상승':'보합')+' · '+signalChange({first:v,close:receipt.close});
  outcomes.push({first:v,...(recovery?.recovered?{recovery}:{}),base:v.base,date:receipt?.date??maturityDay(r),close:receipt?.close,
   match:match&&receipt?.status==='일치',status,timing:observationTiming(v.day,v.checked)});
 }
 return outcomes;
}
