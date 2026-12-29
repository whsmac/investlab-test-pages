import {validDay} from '../market/phase15-model.mjs';
import {weightedMedian} from './tracker-model.mjs';

// Keep the matching pool and existing weights fixed. Remove one cohort
// of match end dates at a time. Never use the live window's future.
export function yearStability(matches,weights,asOf){
 if(!validDay(asOf)||!Array.isArray(matches)||matches.length!==weights?.length||
    new Set(matches.map(r=>r.end)).size!==matches.length||
    matches.some((r,i)=>!validDay(r.end)||!validDay(r.outcomeEnd)||r.end>=r.outcomeEnd||r.outcomeEnd>=asOf||
     !Number.isFinite(weights[i])||weights[i]<=0||r.futurePathPct?.length!==10||!r.futurePathPct.every(Number.isFinite)))return null;
 const years=[...new Set(matches.map(r=>r.end.slice(0,4)))].sort();
 if(years.length<3)return null;
 const groups=years.map(year=>matches.flatMap((r,i)=>r.end.startsWith(year)?[]:[i]));
 if(groups.some(g=>g.length<10))return null;
 const sessions=Array.from({length:10},(_,k)=>{
  const values=matches.map(r=>r.futurePathPct[k]);
  const sign=Math.sign(weightedMedian(values,weights));
  const changed=groups.flatMap((g,j)=>{
   const subset=weightedMedian(g.map(i=>values[i]),g.map(i=>weights[i]));
   return Math.sign(subset)===sign?[]:[years[j]];
  });
  return {session:k+1,changed,factor:(years.length-changed.length)/years.length};
 });
 return {years,sessions};
}

export function stabilityText(study){
 return ['Yahoo Finance 보고 종가 · 유사 구간 종료 연도를 하나씩 제외해 가중 중앙값의 방향을 다시 계산합니다. 전체와 방향이 같은 비율만큼 추정 변동폭을 유지합니다. 적중률이 아닙니다.',
  ...study.sessions.map(s=>'+'+s.session+'거래일 · 반영 '+(s.factor*100).toFixed(1)+'% · '+(s.changed.length?'방향이 달라지는 제외 연도 '+s.changed.join(', '):'모든 연도에서 방향 유지'))];
}

export function validStability(study,cases){
 if(!Array.isArray(cases)||cases.length<11||cases.some(c=>!validDay(c?.end))||
    !Array.isArray(study?.years)||!Array.isArray(study.sessions)||study.sessions.length!==10)return false;
 const years=[...new Set(cases.map(c=>c.end.slice(0,4)))].sort();
 return years.length>=3&&years.length===study.years.length&&
  years.every((y,i)=>study.years[i]===y&&cases.filter(c=>!c.end.startsWith(y)).length>=10)&&
  study.sessions.every((s,i)=>s?.session===i+1&&Array.isArray(s.changed)&&
   s.changed.every(y=>years.includes(y))&&new Set(s.changed).size===s.changed.length&&
   s.factor===(years.length-s.changed.length)/years.length);
}
