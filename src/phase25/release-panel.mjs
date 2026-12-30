import {followReview} from './rate-events.mjs';
import {el,fold,fmt} from './ui.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {h6Calendar,reportingCalendar} from './receipt-calendar.mjs';
import {upcoming} from './release-calendar.mjs';

const names=new Map(trackerDefinitions.map(d=>[d.id,d.label]));
export function releasePanel(parent,sessions,factor,title='',policy,other,omitted,buffer){
 const grouped=Array.isArray(other)&&other.length>0;
 if(!Array.isArray(sessions)||!sessions.length&&!grouped)return;
 const box=fold(parent,title+(grouped?'양대 지수와 금리 · 발표 대응 '+sessions.length+'일 · 기타 '+other.length+'일':'경제지표 발표와 지수 등락 · '+sessions.length+'거래일'));
 el(box,'small','Yahoo Finance 보고 종가 기준 · 발표와 같은 날의 다른 요인도 포함합니다. 장 마감 후 발표는 다음 거래일에 표시합니다.');
 if(Array.isArray(buffer)){
  el(box,'small','제안 v43 · 최근 25거래일 중 발표 대응일은 유지하고, 다음 거래일이 다른 발표 대응일이 아니면 비교군에서 제외합니다. 제외 '+buffer.length+'일');
  if(buffer.length)el(box,'small',buffer.map(d=>d.previous+' → '+d.date).join(' · '));
 }
 const review=followReview(sessions);
 if(review){
  const details=fold(box,'제안 v87 · 발표 '+sessions.length+'일 중 다음 거래일 대조 '+review.paired+'일 · 방향 유지 '+review.confirmed+'일 · 조정 가능 '+review.eligible+'일');
  el(details,'small','조정 가능 비중은 원래 전망과 반대 방향일 때만 적용합니다. 미확인·중립 일자의 비중은 재분배하지 않습니다.');
  for(const r of review.rows)el(details,'p',r.date+' → '+(r.next??'미확인')+' · '+r.reason+' · '+fmt(100*r.weight)+'%');
 }
 if(policy){
  const line=el(box,'p',policy.source+' · '+policy.announced+' 발표 · '+policy.effective+' 효력 · '+policy.through+'까지 대조 · 보고');
  el(line,'a',' 연준 변경 이력 →').href='https://www.federalreserve.gov/monetarypolicy/openmarket.htm';
  el(box,'small','효력일 전 반응은 제외합니다. 변경 방향이나 금리 수준은 가정하지 않습니다.');
 }
 if(sessions.length&&sessions.every(day=>day?.excess)){
  const above=sessions.filter(day=>day.excess.ratio>0).length;
  el(box,'p','제안 v31 · 세 변동폭 모두 기준 초과 '+above+'/'+sessions.length+'일 · '+(above?'방향과 업종 조건도 함께 적용합니다.':'발표 대응일은 추가 조정 없이 기타 거래일만 기존 비중으로 반영합니다.'));
 }
 if(grouped){
  el(box,'p','제안 · 두 지수의 방향이 같고 금리는 반대인 경우만 방향을 반영합니다. '+(sessions.length?'두 묶음에 각각 50%를 적용합니다.':'발표 대조 조건 미충족으로 '+omitted+'일을 제외하고 기타 거래일만 사용합니다.')+' 기타 거래일은 1.5 확인 일정에 대응되지 않은 날입니다. 마지막 날 변동폭 '+fmt(100*factor)+'% 유지.');
 }else if(sessions.some(d=>d?.peer))el(box,'p','제안 · 두 지수의 등락 방향이 같고 10년물 금리와 반대일 때만 그 방향을 반영합니다. 같은 날 발표는 하나로 셉니다. 해당 일을 뺀 나머지가 3일 이상이면 마지막 거래일의 변동폭 유지율을 다시 계산합니다.');
 else if(sessions.some(d=>d?.yield))el(box,'p','제안 · 지수 상승과 금리 하락이 함께 나타나면 상승, 지수 하락과 금리 상승은 하락으로 봅니다. 나머지는 중립이며 금리 관측이 없는 날은 건너뜁니다.');
 if(!grouped&&Number.isFinite(factor))el(box,'p','제안 · 발표에 대응하는 거래일 중 전망과 반대로 움직인 날의 비율에 따라 발표일 조정 전 변동폭을 최대 25% 줄입니다. 마지막 날 '+fmt(factor*100)+'% 유지 · 지표값은 제외합니다.');
 const days=grouped?[...sessions,...other]:sessions;
 const reviewed=h6Calendar(days.map(d=>d?.date).sort().at(-1));
 for(const day of days){
  if(!Number.isFinite(day?.change)||!Array.isArray(day.events))continue;
  el(box,'p',(grouped?(day.events.length?'발표 대응 · ':'기타 · '):'')+day.previous+' → '+day.date+' · '+(day.change>0?'+':'')+fmt(day.change)+'%');
  if(day.sectors){
   const panel=fold(box,'업종 ETF 11개 · 상승 '+day.sectors.up+' · 하락 '+day.sectors.down+' · 보합 '+day.sectors.flat+' · 신호 반영률 '+fmt(100*day.sectors.support)+'%');
   if(day.sectors.confirmed){
    const counts=Object.entries(day.sectors.confirmed).filter(([ticker])=>day.sectors.moves[ticker]);
    el(panel,'small','대표 종목 중 ETF와 같은 방향 · '+counts.map(([ticker,r])=>ticker+' '+r.same+'/'+r.total).join(' · '));
   }
   el(panel,'small','Yahoo Finance · '+day.sectors.generatedOn+' 게시 · 무조정 보고 종가 기준 · 중립 신호는 0%');
   for(const [key,label] of [[1,'상승'],[0,'보합'],[-1,'하락']]){
    const list=Object.entries(day.sectors.moves??{}).filter(([,v])=>v===key).map(([k])=>k);
    if(list.length)el(panel,'p',label+' · '+list.join(', '));
   }
  }
  if(day.excess?.baseline?.length===3&&day.excess?.fractions?.length===3){
   const {count,baseline,fractions,ratio}=day.excess;
   const detail=fold(box,'제안 v31 · 발표 대응일 초과 변동 반영률 '+fmt(ratio*100)+'%');
   el(detail,'small','전망 기준일까지 기타 '+count+'거래일의 절대변동 중앙값과 비교합니다. 발표의 인과효과로 해석할 수 없습니다.');
   ['선택 지수',day.peer,'미국 10년물'].forEach((name,i)=>el(detail,'p',name+' · 중앙값 '+fmt(baseline[i])+(i===2?'bp':'%')+' · 초과 비율 '+fmt(100*fractions[i])+'%'));
  }
  if(day.follow)el(box,'small','제안 v63 · 다음 거래일 '+(day.follow.date??'대조 보류')+(day.follow.confirmed?' · 방향 유지':' · 발표 신호 중립 처리'));
  if(Number.isFinite(day.strength))el(box,'small','제안 · 두 지수·금리 동시 확인 강도 '+fmt(100*day.strength)+'% · 중립은 0%');
  if(Number.isFinite(day.share))el(box,'small','제안 · 발표 빈도 조정 후 전체 거래일 중 비중 '+fmt(100*day.share)+'%');
  if(Number.isFinite(day.yield?.bp))el(box,'small','미국 10년물 '+fmt(day.yield.bp)+'bp · '+day.yield.source+' · 보고 금리로 계산 · '+(day.direction>0?'상승':day.direction<0?'하락':'중립')+' 가정');
  if(Number.isFinite(day.peerChange)){
   el(box,'p',day.peer+' '+fmt(day.peerChange)+'% · '+(day.singleDirection!==day.direction?'지수 간 불일치로 중립':grouped?'양대 지수·금리 판정':'기존 판정 유지'));
   if(Number.isFinite(day.withoutLast))el(box,'small','이 거래일 제외 시 마지막 날 변동폭 '+fmt(100*day.withoutLast)+'% 유지 · 지수 '+fmt(day.withoutClose)+' 추정');
  }
  for(const event of day.events){
   if(!Array.isArray(event?.ids))continue;
   const line=el(box,'p',event.ids.map(id=>names.get(id)).join(' · ')+' · '+(event.period?
    event.period+(event.ids.includes('fed_target_range')?' 효력':' 기준'):'관측기간 미확인 · 발표일만 사용')+' · '+event.date+' 발표'+(event.afterClose?' (장 마감 후)':'')+' · '+event.source);
   if(reviewed.some(r=>r[4]===event.url&&r[2]===event.date)){
    const link=el(line,'a',' 발표 출처 →');
    link.href=event.url;link.target='_blank';link.rel='noopener noreferrer';
   }
  }
 }
}

export function calendarPanel(parent,close){
 const day=new Date().toLocaleDateString('sv-SE',{timeZone:'America/New_York'});
 const next=upcoming(day);
 const pending=reportingCalendar.filter(r=>r[5]&&r[2]===close);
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
