import {el,fold,fmt} from './ui.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {releases,upcoming} from './release-calendar.mjs';

const names=new Map(trackerDefinitions.map(d=>[d.id,d.label]));
export function releasePanel(parent,sessions,factor,title=''){
 if(!Array.isArray(sessions)||!sessions.length)return;
 const box=fold(parent,title+'경제지표 발표와 지수 등락 · '+sessions.length+'거래일');
 el(box,'small','Yahoo Finance 보고 종가 기준 · 발표와 같은 날의 다른 요인도 포함합니다. 장 마감 후 발표는 다음 거래일에 표시합니다.');
 if(Number.isFinite(factor))el(box,'p','제안 · 발표에 대응하는 거래일 중 전망과 반대로 움직인 날의 비율에 따라 발표일 조정 전 변동폭을 최대 25% 줄입니다. 마지막 날 '+fmt(factor*100)+'% 유지 · 지표값은 제외합니다.');
 for(const day of sessions){
  if(!Number.isFinite(day?.change)||!Array.isArray(day.events))continue;
  el(box,'p',day.previous+' → '+day.date+' · '+(day.change>0?'+':'')+fmt(day.change)+'%');
  for(const event of day.events){
   if(!Array.isArray(event?.ids))continue;
   const line=el(box,'p',event.ids.map(id=>names.get(id)).join(' · ')+' · '+event.period+
    (event.ids.includes('fed_target_range')?' 효력':' 기준')+' · '+event.date+' 발표'+(event.afterClose?' (장 마감 후)':'')+' · '+event.source);
   if(releases.some(r=>r[4]===event.url)){
    const link=el(line,'a',' 발표 출처 →');
    link.href=event.url;link.target='_blank';link.rel='noopener noreferrer';
   }
  }
 }
}

export function calendarPanel(parent,close){
 const day=new Date().toLocaleDateString('sv-SE',{timeZone:'America/New_York'});
 const next=upcoming(day);
 const pending=releases.filter(r=>r[5]&&r[2]===close);
 if(!next.length&&!pending.length)return;
 const box=fold(parent,'경제지표 발표 일정 · 미국 동부 기준');
 el(box,'small',day+' 기준 · 1.5에서 확인한 일정만 표시합니다. 예정일은 전망에 반영하지 않습니다.');
 for(const [ids,,date,source] of pending)
  el(box,'p',source+' · '+ids.map(id=>names.get(id)).join(' · ')+' · '+date+' 장 마감 후 발표 · 다음 거래일 종가 대기');
 for(const r of next){
  const link=el(el(box,'p',r.date+' 예정 · '+r.name+' · '),'a',r.source+' →');
  link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
 }
}
