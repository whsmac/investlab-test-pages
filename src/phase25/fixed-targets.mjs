import {horizons,periodLabel} from '../analysis/forecast-periods.mjs';
import {isKnownIndexSession,nextIndexSession,consecutiveIndexCloses} from './index-sessions.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Calendar dates are diagnostic only. Scores still require the observed closes.
export function targetWindow(t){
 if(!validDay(t.published))return {reason:'공개일 미상',dates:[]};
 let base=null;
 for(let offset=1;offset<=7;offset++){
  const day=new Date(Date.parse(t.published)+offset*86400000).toISOString().slice(0,10);
  if(isKnownIndexSession(day)){base=day;break;}
 }
 const dates=[];
 let day=base;
 for(let i=1;day&&i<=horizons.at(-1);i++){
  day=nextIndexSession(day);
  if(day&&horizons.includes(i))dates.push({h:i,day});
 }
 const match=dates.find(r=>r.day===t.target);
 const reason=t.precision==='year-end'?'연말 목표 · 고정 만기 제외':
  !validDay(t.date)||t.date>t.published?'기준일 확인 필요':
  match?periodLabel(match.h)+' 만기 일치 · 종가 대조 필요':
  dates.length<horizons.length?'거래일 달력 범위 확인 필요':'고정 만기 불일치';
 return {base,dates,reason};
}

// Date-only publications become eligible at the next observed session.
export function fixedTargets(targets,history,symbol,h){
 if(!horizons.includes(h))return [];
 const origins=new Map();
 for(const t of targets){
  if(t.index!==symbol||t.precision==='year-end'||!validDay(t.target)||!validDay(t.published)||
     !validDay(t.date)||t.date>t.published||typeof t.source!=='string'||!t.source.trim()||!Number.isFinite(t.level)||t.level<=0)continue;
  const {base,dates}=targetWindow(t);
  if(!base||dates.find(d=>d.h===h)?.day!==t.target)continue;
  const i=history.findIndex(r=>r.date===base);
  // The calendar identifies the base even when it is the first stored close.
  if(i<0||history[i+h]?.date!==t.target)continue;
  if(!history.slice(i+1,i+h+1).every((r,j)=>consecutiveIndexCloses(history[i+j],r,7)&&
   nextIndexSession(history[i+j].date)===r.date))continue;
  if(!origins.has(i))origins.set(i,new Map());
  const quotes=origins.get(i),key=t.source.trim().toLowerCase();
  if(!quotes.has(key))quotes.set(key,t.level);
  else if(quotes.get(key)!==t.level)quotes.set(key,null);
 }
 const samples=[];
 for(const [i,quotes] of origins){
  const levels=[...quotes.values()].filter(Number.isFinite).sort((a,b)=>a-b);
  if(!levels.length)continue;
  const n=levels.length,estimate=(levels[Math.floor(n/2)]+levels[Math.floor((n-1)/2)])/2;
  const base=history[i].close,end=history[i+h].close;
  samples.push({base,sources:n,date:history[i].date,target:history[i+h].date,estimate,end,
   correct:Math.sign(estimate-base)===Math.sign(end-base),error:100*Math.abs(estimate/end-1),hold:100*Math.abs(base/end-1)});
 }
 return samples.sort((a,b)=>a.date.localeCompare(b.date));
}


// Earliest eligible origin wins. The prior target close may be the next base.
export function distinctTargets(samples){
 const selected=[];
 for(const row of [...samples].sort((a,b)=>a.date.localeCompare(b.date))){
  if(!selected.length||row.date>=selected.at(-1).target)selected.push(row);
 }
 return selected;
}

// Explain a calendar match separately from an observed, scoreable target.
export function targetEvidence(t,rows){
 const {base,dates,reason}=targetWindow(t);
 const match=dates.find(v=>v.day===t.target);
 if(!match||t.precision==='year-end'||!validDay(t.date)||t.date>t.published)return reason;
 const label=periodLabel(match.h)+' · '+base+' 기준 · ';
 if(!Number.isFinite(t.level)||t.level<=0||!t.source?.trim())return label+'목표값 또는 출처 확인 필요';
 const i=rows.findIndex(r=>r.date===base);
 if(i<0)return label+'기준 종가 미확보';
 if(rows.at(-1).date<t.target)return label+'만기 종가 대기';
 return label+(fixedTargets([t],rows,t.index,match.h).length?'개별 종가 대조 가능 · 같은 출처 상충 시 집계 제외':'거래일 누락 또는 종가 확인 필요');
}
