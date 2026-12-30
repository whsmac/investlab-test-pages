import {DAILY} from '../market/phase15-account-daily.mjs';
import {restoredReleasePrefix} from '../market/phase15-account-history.mjs';
import {el,fold} from './ui.mjs';

// Only validated account rows. Keep account-only observations outside votes,
// including on days when the market archive has no matching observation.
export function latestObservations(rows,through){
 const feeds=new Map();
 for(const r of rows){
  if(restoredReleasePrefix(r)!=='p15obs'||r.format!=='P15_DAILY_2'||r.scope!=='private-descriptive-only')continue;
  const previous=feeds.get(r.feed);
  if(previous?.date>r.asOf)continue;
  if(previous?.date===r.asOf){
   if(previous.value!==r.value||previous.state!==r.state)previous.conflict=true;
   continue;
  }
  feeds.set(r.feed,{date:r.asOf,value:r.value,state:r.state});
 }
 return [...feeds].map(([feed,r])=>{
  const {series,unit,id}=DAILY[feed];
  const held=r.conflict?'동일 출처 값 충돌':r.state==='revision'?'정정 대조 중':
   r.state==='single'?'단일 원천':null;
  return {series,id,date:r.date,after:r.date>through,held,unit,value:held?null:r.value};
 }).sort((a,b)=>b.date.localeCompare(a.date)||a.series.localeCompare(b.series));
}

export function observationPanel(target,walk){
 const rows=walk.observations;
 if(rows?.length===0)return;
 const box=fold(target,'제안 v298 · 1.5 개인 보관본의 최근 관측');
 if(!rows)return el(box,'small','일별 보관본 복원 미완료 · 대조 보류');
 el(box,'small','공통 종가 '+walk.through+' 기준 · 출처별 마지막 보고 관측입니다. 발표일은 미확인으로 두고 모의 입력과 성과에서 제외합니다.');
 for(const r of rows)el(box,'small',[r.series,'기준 '+r.date,r.held??'보고 '+r.value+' '+r.unit,
  r.after?'공통 종가 이후':''].filter(Boolean).join(' · '));
}
