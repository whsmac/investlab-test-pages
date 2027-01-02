import {nextIndexSession} from './index-sessions.mjs';
// Local observations only. Never reconstruct an observation from earlier bars.
import {validDay} from '../market/phase15-model.mjs';
import {horizons} from '../analysis/forecast-periods.mjs';
const key='investlab.25.floorObservations.v1';
const positive=v=>Number.isFinite(v)&&v>0;
function valid(v){
 if(v?.previous!=null){
  const p=v.previous;
  if(v.days!==2||!validDay(p.day)||p.day<=v.date||p.day>=v.day||!positive(p.close)||!positive(p.floor)||
     100*(p.floor-p.close)/p.floor<v.threshold)return false;
 }
 return v&&['NDX','SPX'].includes(v.symbol)&&horizons.includes(v.horizon)&&[1,2].includes(v.days)&&
  validDay(v.date)&&validDay(v.day)&&v.date<v.day&&positive(v.close)&&positive(v.floor)&&positive(v.threshold)&&
  typeof v.created==='string'&&typeof v.checked==='string'&&Number.isFinite(Date.parse(v.created))&&
  Number.isFinite(Date.parse(v.checked))&&v.checked>=v.created&&v.checked.slice(0,10)>=v.day&&
  100*(v.floor-v.close)/v.floor>=v.threshold;
}
export function observations(store){
 const rows=JSON.parse(store.getItem(key)??'[]');
 if(!Array.isArray(rows)||!rows.every(valid))throw Error('경로 알림 보관 기록 확인 필요');
 return rows;
}
export function observeFloor(store,result,now=new Date()){
 if(!result.hit||!result.observation)return;
 const checked=now.toISOString();
 const rows=observations(store);
 const initial=rows.length;
 const fields=['symbol','date','created','day','horizon','threshold','days'];
 const saved=[result.observation,...(result.otherHits??[])].map(hit=>{
  const v={...hit,checked};
  if(!valid(v))throw Error('경로 알림 판정 근거 확인 필요');
  const first=rows.find(r=>fields.every(k=>r[k]===v[k]));
  if(first)return first;
  rows.push(v);
  return v;
 });
 if(rows.length!==initial)store.setItem(key,JSON.stringify(rows));
 return saved[0];
}

import {evaluate} from './records.mjs';
import {interimFloor,savedThresholds} from './issued-spread.mjs';

// Same conservative UTC boundary as the issue archive, including short sessions.
export function observationTiming(day,checked){
 const next=nextIndexSession(day);
 const stamp=Date.parse(checked);
 if(!next||!Number.isFinite(stamp)||stamp<Date.parse(day+'T17:00:00Z'))return '시각 확인 필요';
 return stamp<Date.parse(next+'T17:00:00Z')?'다음 거래일 기준시각 전':'지연 확인';
}

// Only count a rule once per issue. Never replace a revised first hit with a later hit.
export function observedOutcomes(ranges,indices,seen){
 const batches=new Map(),results=[];
 const key=r=>JSON.stringify([r.symbol,r.date,r.created,r.horizon]);
 for(const v of seen){
  if(!batches.has(key(v)))batches.set(key(v),[]);
  batches.get(key(v)).push(v);
 }
 for(const {record:r,peers,date,close} of ranges){
  const batch=batches.get(key(r));
  if(!batch)continue;
  batches.delete(key(r));
  const points=evaluate(r,indices.get(r.symbol)??[]);
  const rules=new Set();
  for(const v of batch.sort((a,b)=>Date.parse(a.checked)-Date.parse(b.checked))){
   const rule=v.days+'-'+v.threshold;
   if(rules.has(rule)||Date.parse(v.checked)>=Date.parse(date+'T17:00:00Z')||
      !savedThresholds(peers,v.days).includes(v.threshold))continue;
   rules.add(rule);
   const i=points.findIndex(p=>p.date===v.day);
   const match=points.length===r.horizon&&points.at(-1).date===date&&points.at(-1).close===close&&
    i>=v.days-1&&points[i].close===v.close&&interimFloor({peers},points[i])?.floor===v.floor&&
    (v.days===1||(v.previous?.day===points[i-1].date&&v.previous.close===points[i-1].close&&
     v.previous.floor===interimFloor({peers},points[i-1])?.floor));
   results.push({first:v,date,close,base:r.values[0],match,timing:observationTiming(v.day,v.checked)});
  }
 }
 return results;
}

// Group only observed hits. An absent log cannot prove the alert did not fire.
export function observedSummary(outcomes){
 const groups=new Map();
 for(const {first:v,match,date,close,base,timing} of [...outcomes].sort((a,b)=>a.date.localeCompare(b.date))){
  if(!match||timing==='시각 확인 필요')continue;
  const key=JSON.stringify([v.symbol,v.horizon,v.days,v.threshold,timing]);
  if(!groups.has(key))groups.set(key,{timing,symbol:v.symbol,horizon:v.horizon,days:v.days,threshold:v.threshold,
   n:0,overlap:0,belowBase:0,belowSignal:0,recovered:0});
  const g=groups.get(key);
  if(g.through&&v.date<g.through){g.overlap++;continue;}
  g.n++;
  g.through=date;
  if(close<base)g.belowBase++;
  if(close<v.close)g.belowSignal++;
  if(v.close<base&&close>=base)g.recovered++;
 }
 return [...groups.values()];
}

export function signalChange({first,close}){
 const pct=100*(close/first.close-1);
 return '관측 종가 대비 만기 '+(pct>0?'+':'')+pct.toFixed(2)+'%';
}
