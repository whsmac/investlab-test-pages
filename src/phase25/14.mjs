import {pathConflicts} from './maturity-revisions.mjs';
import {annualNoticeText,pendingAnnual,sameEndForecasts} from './common-maturity.mjs';
import {dipLimit} from './leader-dip.mjs';
import {observeDip,observeRebound} from './rebound-observations.mjs';
import {settledRanges} from './issued-spread.mjs';
import {observationTiming,observeFloor,observations,observedOutcomes,signalChange} from './alert-observations.mjs';
import {beforeCloseIssues,archiveKey,reviewCandidates,readStoredIssues,settleIssues} from './records.mjs';
import {models,horizons} from '../analysis/phase25-market-forecast.mjs';
import {periodLabel} from '../analysis/forecast-periods.mjs';
import {researchDay,library,takeMaterial,libraryKey} from './library.mjs';
import {sourceNotes} from './source-notes.mjs';
import {releaseSessions} from './release-calendar.mjs';
import {reportingCalendar} from './receipt-calendar.mjs';
import {releasePanel,calendarPanel} from './release-panel.mjs';
import {epsReferences} from './reference-evidence.mjs';
import {targetWindow} from './fixed-targets.mjs';
import {publishedOutlooks} from './outlooks.mjs';
import {briefingItems,publishedNews} from './news.mjs';
import {createBoardBriefReader} from '../market/phase15-fed-briefing.mjs';
import {existingM2Client,AUTH_STORAGE,CONFIG_STORAGE} from '../market/phase15-private-m2.mjs';
import {renderBoardBriefing} from '../ui/phase15-fed-briefing-ui.mjs';
import {alertKey,decide,creditKinds} from './alerts.mjs';
import {el,select,input,fold,fmt,indices,plot} from './ui.mjs';

export function comparable(a,b){
 return a.index===b.index&&a.target===b.target&&a.precision===b.precision;
}
export function render(root,market){
 const local=library();
 const dayParam=new URLSearchParams(location.search).get('marketDay');
 const focus=takeMaterial(local,'14')??publishedNews.find(r=>r.marketDay&&r.marketDay===dayParam);
 if(dayParam)history.replaceState(null,'',location.pathname+location.hash);
 const items=briefingItems(local),news=items.filter(r=>r.kind==='news').sort((a,b)=>b.date.localeCompare(a.date));
 const targets=[...publishedOutlooks,...items.filter(r=>r.kind==='target')];
 const section=el(root,'section');
 el(section,'h2','기관 전망 · 추정');
 if(!targets.length)el(section,'p','반영된 전망 없음');
 if(targets.length){
  const picker=select(section,'비교 기준',Object.fromEntries(targets.map((r,i)=>[i,r.date+' · '+r.source+' · '+r.index+' · '+r.target])));
  if(focus?.kind==='target')picker.value=String(targets.indexOf(focus));
  const body=el(section,'div');body.className='outlook-grid';
  function draw(){
   body.replaceChildren();
   const base=targets[+picker.value],group=targets.filter(r=>comparable(base,r)).sort((a,b)=>a.date.localeCompare(b.date));
   if(group.length>1)plot(el(body,'div'),{'목표 지수':group.map(r=>r.level)},group.map(r=>r.date),[],{calendar:true,sources:group.map(r=>r.source)});
   for(const r of targets){
    const row=el(body,'article');
    el(row,'b',r.source+' · '+r.index+' '+fmt(r.level));
    el(row,'p','기준일 '+r.date+' · 목표일 '+r.target);
    if(r===base){
     const {base:start,dates,reason}=targetWindow(r);
     const audit=fold(row,'고정 만기 대조 · '+reason);
     if(start)el(audit,'p','공개일 다음 거래일 '+start+' 기준 · XNYS 예정일');
     for(const {h,day} of dates)el(audit,'small',periodLabel(h)+' · '+day);
    }
    if(!comparable(base,r))el(row,'p','비교 불가 · 목표일·시점 구분 또는 지수 다름');
    else el(row,'small','선택 전망 대비 '+fmt(r.level-base.level)+'포인트');
    if(r.published&&r.kind!=='target'){
     const citation=fold(row,'공개 기사 · 최신 여부 미확인');
     el(citation,'p','공개 기사 '+r.published+' · 기관 공개 요약 보관판 · 원 보고서와 최신 여부 미확인');
     const link=el(citation,'a','발행기관 공개 기사 →');
     link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
    }else{
     if(r.published)el(row,'small','공개일 '+r.published+' · 사용자 기록 · 추정');
     const text=fold(row,'사용자 자료 원문 · '+r.title);
     el(text,'p',r.body);
     if(r===focus&&r===base){text.open=true;requestAnimationFrame(()=>row.scrollIntoView());}
     if(r.url){
      const link=el(row,'a','사용자 제공 출처 · '+new URL(r.url).hostname+' →');
      link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
     }
    }
   }
  }
  picker.onchange=draw;draw();
 }
 sourceNotes(section);
 const eps=fold(section,'나스닥100 EPS 성장률 전망 · 1.5 참고 자료');
 el(eps,'p','연간 전망의 조정 기준이 서로 달라 직접 비교하지 않습니다. 분기 전망은 연간 성장률로 환산하지 않습니다. 2027년 순이익률은 확인되지 않았습니다.');
 for(const r of epsReferences){
  const article=el(eps,'article');
  el(article,'b',r.period+' · '+r.metric+' '+r.value+r.unit+' '+r.kind);
  el(article,'p',r.source+' · 발표 '+r.published+' · '+r.basis);
  const link=el(article,'a','출처 원문 →');
  link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
 }
 el(root,'h2','일간 뉴스 브리핑');
 if(market?.briefing.current)el(root,'p',market.briefing.current+' · Yahoo Finance 종가 보고 · '+market.briefing.direction);
 calendarPanel(root,market?.indices.get('NDX')?.at(-1)?.date);
 if(market)for(const [symbol,rows] of market.indices){
  const days=releaseSessions(rows,20,reportingCalendar);
  if(days.length)releasePanel(root,days,null,indices[symbol]+' · 최근 20거래일 ');
 }
 const dayKey=libraryKey()+'.newsDay';
 const savedDay=sessionStorage.getItem(dayKey);
 const initialDay=news.some(r=>r.date===savedDay)?savedDay:news[0]?.date||researchDay();
 const day=input(root,'뉴스 기준일','date',focus?.kind==='news'?focus.date:initialDay);
 const daily=el(root,'div');daily.className='briefing-grid';
 function showDay(){
  daily.replaceChildren();
  const rows=news.filter(r=>r.date===day.value);
  if(!rows.length)el(daily,'p','해당 날짜에 반영된 뉴스가 없습니다.');
  for(const r of rows){
   const row=el(daily,'article');
   if(r===focus)requestAnimationFrame(()=>row.scrollIntoView());
   el(row,'b',r.title);
   const detail=fold(row,r.source+' · '+r.date);
   el(detail,'p',r.source+' · '+(r.observationBasis?'보도 ':'')+r.date+' · '+(r.classification||'개인 자료'));
   if(r.marketDay)el(detail,'small','시장 기준일 '+r.marketDay);
   el(detail,'p',r.body);
   if(r.url){
    const link=el(detail,'a','출처 원문 →');
    link.href=r.url;link.rel='noopener noreferrer';link.target='_blank';
   }
   if(r===focus)detail.open=true;
  }
  const key=libraryKey()+'.discussion.'+day.value;
  const memo=el(el(daily,'label','토의 메모 · 현재 탭'),'textarea');
  memo.value=sessionStorage.getItem(key)||'';
  memo.oninput=()=>sessionStorage.setItem(key,memo.value);
 }
 const dates=select(root,'자료가 있는 날',Object.fromEntries([...new Set(news.map(r=>r.date))].map(date=>[date,date])));
 root.insertBefore(dates.parentElement,daily);
 dates.onchange=()=>{day.value=dates.value;day.onchange();};
 day.onchange=()=>{
  dates.value=day.value;
  if(dates.value)sessionStorage.setItem(dayKey,dates.value);
  showDay();
 };
 dates.value=day.value;
 showDay();
 const fed=fold(root,'1.5 연준 브리핑 · 보관본');
 const panel=el(fed,'div');
 function redraw(){panel.replaceChildren();renderBoardBriefing(panel,reader);}
 const reader=createBoardBriefReader({getClient:()=>existingM2Client(),onChange:redraw});
 redraw();
 window.addEventListener('storage',event=>{
  if([AUTH_STORAGE,CONFIG_STORAGE,null].includes(event.key))reader.clear();
 });
 window.addEventListener('pagehide',()=>reader.clear());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)reader.clear();});
 el(root,'a','기존 개인 뉴스 브리핑 →').href='news-briefing.html';
 el(root,'p');el(root,'a','자료 반영 · 13 →').href='#13';
 el(root,'h2','알림 조건·판정 근거');
 el(root,'small','제안 · 조건이 있으면 08 화면을 보는 동안 시간마다 게시 종가를 확인합니다. 외부 발송 없음');
 const list=el(root,'div'),form=el(root,'form');
 const floorKind=k=>k==='pathFloor'||k==='pathFloor2';
 const groupKind=k=>floorKind(k)||k==='spread'||k==='rangeExit'||k==='jointRise'||k==='jointLoss'||k==='leaderLoss'||k==='firstRankDrop'||k==='fallReversal'||k==='behindBoth'||k==='jointShort'||k==='partialCases'||k==='weightRise'||k==='blockSplit'||k==='v3FallRisk'||k==='outsidePool'||k==='missedAll'||k==='windowSplit'||k==='noFallCase'||k==='rankSplit'||k==='pairLoss'||k==='pairFall'||k==='rankUpset'||k==='windowLoss'||k==='firstRankLoss'||k==='firstRankRecovery'||k==='firstRankDip'||k==='firstRankDue';
 const usesModel=k=>groupKind(k)||['forecast','inputChange','groupLoss','counterRise','reboundDrop','bullDrop','pathError','dueNext','issueBlock','revisionImpact','maturity','excessError','overshoot','holdLoss','recovered','worstDrop','missedDrop','missedRise'].includes(k);
 const kind=select(form,'유형',{drop:'전일 대비 하락률 이상',turn:'방향 전환 및 변동폭 이상',regime:'국면 전환 · 20거래일 평균선 돌파·이탈',forecast:'사전 전망 · 예상 변동폭 이상',pathFloor2:'만기 전 · 세 모델 경로 하단 이탈률 이상 2거래일 연속',pathFloor:'만기 전 · 세 모델 경로 하단 이탈률 이상',firstRankRecovery:'만기 전 · 기기에서 확인한 기간별 1위 하락 후 첫 기준가 회복',firstRankDip:'만기 전 · 기간별 1위 상승·보합 전망 중 기준가 대비 '+dipLimit+'% 이상 하락',firstRankDue:'전체 후보 중 발행 당시 기간별 1위 · 다음 거래일 만기 예정',firstRankDrop:'최근 만기 · 기간별 1위 상승·보합 예상 후 하락',fallReversal:'최근 발행 · 1위의 모의 오차가 종가 유지보다 전체에서 작고 하락 시 큼',behindBoth:'최근 발행 · 기간별 1위가 항상 상승 적중과 종가 유지 오차 모두 열세',jointShort:'최근 발행 · v3 전체 지표군 동시 비교 건수 부족',partialCases:'최근 발행 · v3 직접 입력 지표의 일부 사례 누락',weightRise:'최근 발행 · v3 상승 전망 중 가중 후 하락 비중 증가',blockSplit:'최근 발행 · 기간별 1위가 최근 공통 표본 4위 이하',v3FallRisk:'최근 발행 · v3 상승·보합 전망과 모든 시작점의 하락 오차 열세',outsidePool:'최근 발행 · 기간별 1위가 장기 모의 오차 4위 이하',missedAll:'최근 발행 · 1위 상승·보합 전망 중 모의 하락 적중 0건',windowSplit:'최근 발행 · 기간별 1위의 모의 오차 상위 3위 포함 여부가 달라짐',noFallCase:'최근 발행 · 기간별 1위 상승 전망에 하락 사례 없음',rankSplit:'최근 발행 · 기간별 1·2위가 상승과 하락으로 엇갈림',pairLoss:'최근 만기 · 기간별 1·2위 모두 종가 유지보다 큰 오차',pairFall:'최근 만기 · 기간별 1·2위 모두 상승 예상 후 하락',rankUpset:'최근 만기 · 동시 저장한 기간별 2위의 오차가 1위보다 작음',windowLoss:'최근 만기 · 1위가 두 모의 구간에서 종가 유지보다 우세했으나 실제 오차는 더 큼',firstRankLoss:'최근 만기 · 전체 후보 중 기간별 1위가 종가 유지보다 큰 오차',leaderLoss:'최근 만기 · 동시 발행 세 후보 중 기간별 선두가 종가 유지보다 큰 오차',jointLoss:'최근 만기 · 세 모델 모두 종가 유지보다 큰 오차',jointRise:'최근 만기 · 세 모델 모두 상승 예상 후 실제 하락',rangeExit:'최근 만기 · 세 모델 전망 범위 이탈',spread:'상위 세 모델 만기 전망 차이 이상',inputChange:'직전 발행 대비 직접 입력 변경',groupLoss:'직전 발행 대비 지표군 전체 제외',counterRise:'최근 20거래일 하락 중 만기 상승 전망',reboundDrop:'반등 전망 후 만기 전 추가 하락률 이상',bullDrop:'만기 전 · 상승 전망 후 기준 종가 대비 하락률 이상',pathError:'만기 전 · 전망 경로 이탈률 이상',issueBlock:'발행 기준 종가 불일치 또는 연속 종가 누락',revisionImpact:'만기 종가 정정 · 방향 적중 또는 오차 우열 변경',dueNext:'다음 거래일 만기 예정',overshoot:'최근 만기 · 방향 적중 중 변동폭 과대 예측 · 초과 오차 이상',excessError:'최근 만기 · 종가 유지 대비 초과 오차 이상',maturity:'최근 만기 · 절대 오차율 이상',missedRise:'최근 만기 · 하락·보합 예상 후 실제 상승률 이상',recovered:'최근 만기 · 상승 적중 전 중간 하락폭 이상',holdLoss:'최근 비중복 만기 2건 모두 종가 유지보다 큰 오차',worstDrop:'누적 비중복 만기 · 놓친 최대 하락률 이상',missedDrop:'최근 만기 · 상승·보합 예상 후 실제 하락률 이상',balanceRelease:'연준 H.4.1 · 발표 후 첫 거래일',release:'주요 발표 · CPI·PPI·PCE·FOMC',event:'선택한 뉴스 기준일의 단어',...creditKinds});
 const symbol=select(form,'지수',indices),threshold=input(form,'변동폭(%)','number'),word=input(form,'단어');
 const options=reviewCandidates(readStoredIssues(localStorage).records);
 const candidate=select(form,'사전 전망 모델',Object.fromEntries(options.map(id=>[models[id],models[id]])));
 const term=select(form,'전망 기간',Object.fromEntries(horizons.map(h=>[h,periodLabel(h)])));
 threshold.min=.001;
 const unitLabel=threshold.parentElement.firstChild;
 const recoveryHint=el(form,'small','같은 지수·기간의 1위 '+dipLimit+'% 하락 조건을 먼저 등록하세요. 이 기기에 하락 기록이 남은 뒤 만기 전에 처음 기준가를 회복한 거래일에만 표시됩니다.');
 kind.onchange=()=>{
  recoveryHint.hidden=kind.value!=='firstRankRecovery';
  const credit=Object.hasOwn(creditKinds,kind.value);
  for(const field of [candidate,term])field.parentElement.hidden=field.disabled=!usesModel(kind.value);
  if(groupKind(kind.value))candidate.parentElement.hidden=candidate.disabled=true;
  symbol.disabled=credit||kind.value==='event';
  threshold.disabled=['fallReversal','behindBoth','jointShort','partialCases','weightRise','blockSplit','v3FallRisk','outsidePool','missedAll','windowSplit','noFallCase','rankSplit','firstRankRecovery','firstRankDip','firstRankDue','firstRankDrop','pairLoss','pairFall','rankUpset','windowLoss','firstRankLoss','holdLoss','leaderLoss','jointLoss','jointRise','rangeExit','inputChange','groupLoss','counterRise','dueNext','issueBlock','revisionImpact','event','release','balanceRelease'].includes(kind.value);word.disabled=kind.value!=='event';
  unitLabel.textContent=floorKind(kind.value)?'세 경로 최저값 대비 하락률(%) ':kind.value==='spread'?'기준 종가 대비 전망 차이(%) ':['bullDrop','reboundDrop'].includes(kind.value)?'발행 기준 종가 대비 하락률(%) ':kind.value==='pathError'?'경로 절대 오차율(%) ':['excessError','overshoot'].includes(kind.value)?'초과 오차(%p) ':kind.value==='missedRise'?'기준 종가 대비 상승률(%) ':['recovered','worstDrop','missedDrop'].includes(kind.value)?'기준 종가 대비 하락률(%) ':kind.value==='maturity'?'절대 오차율(%) ':credit?'스프레드 기준(bp 이상) ':kind.value==='regime'?'돌파·이탈 당일 평균선 이격률(%) ':kind.value==='forecast'?'예상 등락률 절댓값(%) ':'변동폭(%) ';
  threshold.value='';
 };
 kind.onchange();el(form,'button','조건 추가');
 const submit=form.querySelector('button');
 const cancel=el(form,'button','수정 취소');cancel.type='button';cancel.hidden=true;
 let editing=null;
 function resetEdit(){
  editing=null;submit.textContent='조건 추가';cancel.hidden=true;
  form.reset();kind.onchange();
 }
 cancel.onclick=resetEdit;
 const conditions=JSON.parse(localStorage.getItem(alertKey)||'[]');
 function refresh(){
  list.replaceChildren();
  const {records,conflicts,receiptError,unidentified=0,unmatched=[]}=readStoredIssues(localStorage);
  const early=new Set(beforeCloseIssues(records));
  const issues=records.filter(r=>!early.has(r));
  if(early.size){
   const link=el(list,'a','장 마감 전 발행 '+early.size+'건 · 성과와 발행 알람 제외 · 화면 12에서 확인 →');
   link.href='#12';
   link.onclick=()=>sessionStorage.setItem('phase25.maturityFocus','timing');
  }
  if(unidentified){
   const link=el(list,'a','만기 기록 식별 불가 '+unidentified+'건 · 새 만기 대조 보류 · 화면 12에서 확인 →');
   link.href='#12';
   link.onclick=()=>sessionStorage.setItem('phase25.maturityFocus','unidentified');
  }
  if(unmatched.length){
   const link=el(list,'a','만기 기록에 대응하는 발행 원본 확인 필요 '+unmatched.length+'건 · 화면 12에서 확인 →');
   link.href='#12';
   link.onclick=()=>sessionStorage.setItem('phase25.maturityFocus','unmatched');
  }
  if(receiptError)el(list,'small','만기 기록 저장소 확인 필요 · 발행 기반 알람 보류');
  if(conflicts.length){
   const damaged=conflicts.filter(r=>r.differences.some(d=>d.label.startsWith('최초 만기 기록 형식 손상')));
   if(damaged.length)el(list,'small','만기 원본 복구 필요 '+damaged.length+'건 · 새 종가로 덮어쓰지 않고 대조 보류');
   const identity=conflicts.filter(r=>r.differences.some(d=>d.label==='발행 시각·지수·모델·기간 저장값 불일치'));
   if(identity.length)el(list,'small','발행 정보 확인 필요 '+identity.length+'건 · 최초 발행 시각과 대상 확인 전 성과·알람 제외');
   const snapshots=conflicts.filter(r=>r.differences.some(d=>d.label==='최초 중간 종가 저장값 불일치'));
   if(snapshots.length)el(list,'small','최초 중간 종가 저장값 확인 필요 '+snapshots.length+'건 · 발행 기반 알람과 성과 제외');
   const edits=conflicts.filter(r=>r.differences.some(d=>d.label==='만기 정정 이력 불일치'));
   if(edits.length)el(list,'small','만기 정정 이력 확인 필요 '+edits.length+'건 · 발행 기반 알람과 성과 제외');
   const altered=conflicts.filter(r=>r.differences.some(d=>d.label==='최초 만기일·종가·확인 시각 불일치'));
   if(altered.length)el(list,'small','최초 만기 기록 확인 필요 '+altered.length+'건 · 발행 기반 알람과 성과 제외');
   const cases=conflicts.filter(r=>r.differences.some(d=>d.label==='발행 당시 지표별 비교 사례 불일치'||d.label==='발행 당시 유사사례 기간 불일치'));
   if(cases.length)el(list,'small','비교 사례 확인 필요 '+cases.length+'건 · 지표별 사례 일치 여부와 발행 기록 확인');
   const evidence=conflicts.filter(r=>r.differences.some(d=>d.label==='발행 당시 지표 출처·근거 불일치'));
   if(evidence.length)el(list,'small','발행 지표 근거 확인 필요 '+evidence.length+'건 · 성과와 발행 알람 제외');
   const labels=new Set(conflicts.flatMap(r=>r.differences.map(d=>d.label.split(' · ')[0])));
   el(list,'small','성과·발행 알람 제외 · '+[...labels].join(' / '));
   const link=el(list,'a','발행 기록 불일치 '+conflicts.length+'건 · 화면 12에서 확인 →');
   link.href='#12';
   link.onclick=()=>sessionStorage.setItem('phase25.maturityFocus','gap');
  }
  let settlements=[];
  const needsSettlement=conditions.some(c=>(floorKind(c.kind)||['firstRankDrop','pairLoss','pairFall','rankUpset','windowLoss','firstRankLoss','leaderLoss','jointLoss','jointRise','rangeExit','revisionImpact','maturity','excessError','overshoot','holdLoss','recovered','worstDrop','missedDrop','missedRise'].includes(c.kind))&&!c.paused);
  if(market&&issues.length&&(needsSettlement||localStorage.getItem(archiveKey+'.maturity'))){
   try{settlements=settleIssues(localStorage,issues,market.indices,new Date(),{readOnly:!needsSettlement});}
   catch{el(list,'small','최초 만기 종가 저장소 확인 필요 · 세 모델 범위 이탈은 보류하고 나머지는 현재 게시 종가로 판정');}
  }
  if(market&&issues.length){
   const settled=new Set(settlements.map(v=>v.record));
   const annual=pendingAnnual(issues.filter(r=>!settled.has(r)),market.indices);
   if(annual.length){
    const link=el(list,'a','1년 기준가 미만 후속 전망 '+annual.length+'건 · 화면 12에서 확인 →');
    link.href='#12';
    link.onclick=()=>sessionStorage.setItem('phase25.maturityFocus','annual');
    for(const v of annual)el(list,'small',v.symbol+' · '+v.model+' · '+v.due+' 만기 · '+periodLabel(v.h)+' · '+annualNoticeText(v));
   }
  }
  const blocked=sameEndForecasts(settlements).filter(g=>g.held);
  if(blocked.length){
   const link=el(list,'a','기간별 공통 만기 비교 보류 '+blocked.length+'묶음 · 화면 12에서 확인 →');
   link.href='#12';
   link.onclick=()=>sessionStorage.setItem('phase25.maturityFocus','calendar');
   el(list,'small',[...new Set(blocked.map(g=>g.held))].join(' / '));
  }
  const pathGroups=pathConflicts(settlements);
  if(pathGroups.count){
   const link=el(list,'a','같은 기간 최초 중간 종가 기록 불일치 '+pathGroups.count+'묶음 · 화면 12에서 확인 →');
   link.href='#12';
   link.onclick=()=>sessionStorage.setItem('phase25.maturityFocus','pathConflict');
  }
  const pendingPaths=settlements.filter(r=>r.interimPending);
  if(pendingPaths.length){
   const link=el(list,'a','중간 경로 재대조 보류 '+pendingPaths.length+'건 · 화면 12에서 확인 →');
   link.href='#12';
   link.onclick=()=>sessionStorage.setItem('phase25.maturityFocus','pathPending');
  }
  const changedPaths=settlements.filter(r=>r.changedInterim);
  if(changedPaths.length){
   const changedCloses=changedPaths.filter(v=>v.observedChanged);
   if(changedCloses.length)el(list,'small','중간 보고 종가 경로 변경 '+changedCloses.length+'건 · 최초 대조 유지');
   const days=new Set(changedPaths.flatMap(r=>(r.pathEdits??[]).map(x=>r.record.symbol+' '+x.date)));
   if(days.size)el(list,'small','변경된 지수별 중간 종가 '+days.size+'건 · 같은 지수와 날짜는 한 번만 표시 · '+[...days].sort().slice(0,3).join(' · ')+(days.size>3?' 외':''));
   const revised=changedPaths.filter(({interim:a,changedInterim:b})=>a.belowDays!==undefined&&
    (a.firstRecovery!==b.firstRecovery||a.firstRelapse!==b.firstRelapse||a.belowDays!==b.belowDays));
   if(revised.length)el(list,'small','기준 미만 일수 또는 회복·재하회 기록 변경 '+revised.length+'건 · 최초 대조 유지');
   const moved=changedPaths.filter(v=>v.interim.firstBelow!==undefined&&v.interim.firstBelow!==v.changedInterim.firstBelow);
   if(moved.length)el(list,'small','보고 종가 재대조 · 첫 기준가 하회일 변경 '+moved.length+'건 · 최초 기록 유지');
   const link=el(list,'a','중간 경로 대조값 변경 '+changedPaths.length+'건 · 화면 12에서 확인 →');
   link.href='#12';
   link.onclick=()=>sessionStorage.setItem('phase25.maturityFocus','interim');
  }
  let results=[];
  if(market&&settlements.length&&conditions.some(c=>floorKind(c.kind)&&!c.paused)){
   try{results=observedOutcomes(settledRanges(settlements),market.indices,observations(localStorage));}
   catch{el(list,'small','기기 알림 만기 기록 확인 필요');}
  }
  conditions.forEach((condition,i)=>{
   const row=el(list,'article'),result=decide(condition,market,items,new Date(),issues,settlements,localStorage);
   const {hit,reason,issueDate,sourceUrl,focusModel}=result;
   const name=floorKind(condition.kind)?periodLabel(condition.horizon)+(condition.kind==='pathFloor2'?' 2거래일 연속':'')+' 경로 하단 이탈 '+condition.threshold+'% 이상':condition.kind==='firstRankRecovery'?periodLabel(condition.horizon)+' 기간별 1위 하락 알람 확인 후 첫 기준가 회복':condition.kind==='firstRankDip'?periodLabel(condition.horizon)+' 기간별 1위 상승·보합 전망 중 '+dipLimit+'% 이상 하락':condition.kind==='firstRankDue'?periodLabel(condition.horizon)+' 전체 후보 중 기간별 1위 다음 거래일 만기':condition.kind==='firstRankDrop'?periodLabel(condition.horizon)+' 기간별 1위 상승·보합 예상 후 하락':condition.kind==='fallReversal'?periodLabel(condition.horizon)+' 1위의 모의 오차가 종가 유지보다 전체에서 작고 하락 시 큼':condition.kind==='behindBoth'?periodLabel(condition.horizon)+' 기간별 1위가 항상 상승 적중과 종가 유지 오차 모두 열세':condition.kind==='jointShort'?periodLabel(condition.horizon)+' v3 전체 지표군 동시 비교 건수 부족':condition.kind==='partialCases'?periodLabel(condition.horizon)+' v3 직접 입력 지표의 일부 사례 누락':condition.kind==='weightRise'?periodLabel(condition.horizon)+' v3 상승 전망 중 가중 후 하락 비중 증가':condition.kind==='blockSplit'?periodLabel(condition.horizon)+' 기간별 1위가 최근 공통 표본 4위 이하':condition.kind==='v3FallRisk'?periodLabel(condition.horizon)+' v3 상승·보합 전망과 모든 시작점의 하락 오차 열세':condition.kind==='outsidePool'?periodLabel(condition.horizon)+' 기간별 1위가 장기 모의 오차 4위 이하':condition.kind==='missedAll'?periodLabel(condition.horizon)+' 1위 상승·보합 전망 중 모의 하락 적중 0건':condition.kind==='windowSplit'?periodLabel(condition.horizon)+' 1위의 평가 구간별 상위 3위 차이':condition.kind==='noFallCase'?periodLabel(condition.horizon)+' 1위 상승 전망에 하락 사례 없음':condition.kind==='rankSplit'?periodLabel(condition.horizon)+' 동시 발행 1·2위 방향 엇갈림':condition.kind==='pairLoss'?periodLabel(condition.horizon)+' 1·2위 모두 종가 유지보다 큰 오차':condition.kind==='pairFall'?periodLabel(condition.horizon)+' 1·2위 모두 상승 예상 후 하락':condition.kind==='rankUpset'?periodLabel(condition.horizon)+' 동시 저장한 2위가 1위보다 작은 오차':condition.kind==='windowLoss'?periodLabel(condition.horizon)+' 1위의 두 모의 구간 우세 후 실제 초과 오차':condition.kind==='firstRankLoss'?periodLabel(condition.horizon)+' 전체 후보 중 기간별 1위가 종가 유지보다 큰 오차':condition.kind==='leaderLoss'?periodLabel(condition.horizon)+' 동시 발행 세 후보 중 기간별 선두가 종가 유지보다 큰 오차':condition.kind==='jointLoss'?periodLabel(condition.horizon)+' 세 모델 모두 종가 유지보다 큰 오차':condition.kind==='jointRise'?periodLabel(condition.horizon)+' 세 모델 상승 예상 후 하락':condition.kind==='rangeExit'?periodLabel(condition.horizon)+' 만기 전망 범위 이탈':condition.kind==='spread'?periodLabel(condition.horizon)+' 세 모델 전망 차이 '+condition.threshold+'% 이상':condition.kind==='groupLoss'?condition.model+' '+periodLabel(condition.horizon)+' 지표군 전체 제외':condition.kind==='counterRise'?condition.model+' '+periodLabel(condition.horizon)+' 최근 20거래일 하락 중 만기 상승 전망':condition.kind==='inputChange'?condition.model+' '+periodLabel(condition.horizon)+' 직접 입력 변경':
    condition.kind==='holdLoss'?condition.model+' '+periodLabel(condition.horizon)+' 비중복 만기 2건 연속 종가 유지보다 큰 오차':
    condition.kind==='issueBlock'?condition.model+' '+periodLabel(condition.horizon)+' 성과 대조 보류':
    condition.kind==='revisionImpact'?condition.model+' '+periodLabel(condition.horizon)+' 만기 종가 정정으로 판정 변경':
    condition.kind==='dueNext'?condition.model+' '+periodLabel(condition.horizon)+' 다음 거래일 만기 예정':
    condition.kind==='balanceRelease'?'연준 H.4.1':condition.kind==='release'?'주요 발표':condition.kind==='event'?'이벤트':(usesModel(condition.kind)?condition.model+' '+periodLabel(condition.horizon)+(condition.kind==='missedRise'?' 하락·보합 예상 후 상승 ':condition.kind==='recovered'?' 상승 적중 전 중간 하락폭 ':condition.kind==='worstDrop'?' 누적 비중복 만기 · 놓친 최대 하락률 ':condition.kind==='missedDrop'?' 상승·보합 예상 후 하락 ':condition.kind==='reboundDrop'?' 반등 전망 후 추가 하락 ':condition.kind==='bullDrop'?' 상승 전망 후 기준 종가 대비 하락 ':condition.kind==='pathError'?' 만기 전 경로 이탈 ':condition.kind==='overshoot'?' 방향 적중 중 변동폭 과대 예측 · 초과 오차 ':condition.kind==='excessError'?' 종가 유지 대비 초과 오차 ':condition.kind==='maturity'?' 만기 오차 ':' 예상 변동 '):condition.kind==='regime'?'국면 전환 ':condition.kind==='drop'?'하락 ':'방향 전환 ')+condition.threshold+(['excessError','overshoot'].includes(condition.kind)?'%p':'%');
   const title=Object.hasOwn(creditKinds,condition.kind)?creditKinds[condition.kind]+' '+condition.threshold+'bp 이상':
    (condition.kind==='event'?condition.date+' · '+condition.word:condition.symbol)+' · '+name;
   el(row,'b',title+' · '+(condition.paused?'일시정지':hit?'조건 도달':'대기'));
   el(row,'p',reason);
   if(result.reboundObservation||result.dipObservation){
    try{
     const first=(result.dipObservation?observeDip:observeRebound)(localStorage,result);
     if(first)el(row,'small','이 기기 최초 확인 '+new Date(first.checked).toLocaleString('ko-KR')+' · '+first.day+' 보고 종가 '+first.close.toFixed(2)+' · '+observationTiming(first.day,first.checked));
    }catch{el(row,'small','반등 전망 알람 저장소 확인 필요');}
   }else if(hit&&condition.kind==='reboundDrop')el(row,'small','발행 당시 설정 또는 관측 시각 불일치 · 실제 기록 제외');
   if(result.observation){
    try{
     const first=observeFloor(localStorage,result);
     el(row,'small',observationTiming(first.day,first.checked)+' · 이 기기에서 해당 종가 기준 최초 확인 '+new Date(first.checked).toLocaleString('ko-KR')+
      (first.close!==result.observation.close?' · 보고 종가 변경 · 최초 '+first.close.toFixed(2):''));
    }catch{el(row,'small','경로 알림 기록 저장소 확인 필요');}
   }
   if(!hit&&floorKind(condition.kind)){
    try{
     const last=observations(localStorage).filter(v=>v.symbol===condition.symbol&&v.horizon===condition.horizon&&
      v.days===(condition.kind==='pathFloor2'?2:1)&&v.threshold===condition.threshold).at(-1);
     if(last)el(row,'small','같은 조건의 과거 기기 관측 · '+last.day+' 보고 종가 '+last.close.toFixed(2)+' · 추정 하단 '+last.floor.toFixed(2));
    }catch{el(row,'small','경로 알림 기록 저장소 확인 필요');}
   }
   if(floorKind(condition.kind)&&!condition.paused){
    const outcome=results.findLast(({first:v})=>v.symbol===condition.symbol&&v.horizon===condition.horizon&&
     v.threshold===condition.threshold&&v.days===(condition.kind==='pathFloor2'?2:1));
    if(outcome){
     const {first:v,date,match}=outcome;
     el(row,'small','최근 만기 대조 · '+v.day+' → '+date+' · '+(match?outcome.timing+' · '+signalChange(outcome):'관측 근거 재확인 필요'));
    }
   }
   if(sourceUrl){
    const link=el(row,'a','연준 발표 원문 ↗');
    link.href=sourceUrl;link.target='_blank';link.rel='noopener noreferrer';
   }
   if(hit&&condition.kind!=='event'){
    function actionLink(host,title,model,date){
     const action=el(host,'a',title);
     action.href=usesModel(condition.kind)?'#12':'market-forecast.html';
     action.onclick=()=>{
      sessionStorage.setItem('phase25.index',condition.symbol);
      if(!usesModel(condition.kind))return;
      if(['leaderLoss','jointRise','jointLoss'].includes(condition.kind))sessionStorage.setItem('phase25.maturityFocus',condition.kind);
      if(['firstRankDrop','fallReversal','behindBoth','jointShort','partialCases','weightRise','blockSplit','v3FallRisk','outsidePool','missedAll','windowSplit','noFallCase','rankSplit','pairLoss','pairFall','rankUpset','windowLoss','firstRankLoss','recovered','overshoot'].includes(condition.kind))sessionStorage.setItem('phase25.maturityFocus',condition.kind);
      if(condition.kind==='firstRankDue')sessionStorage.setItem('phase25.maturityFocus','schedule');
      if(condition.kind==='holdLoss')sessionStorage.setItem('phase25.maturityFocus','holdLoss');
      if(condition.kind==='worstDrop')sessionStorage.setItem('phase25.maturityFocus','downside');
      if(condition.kind==='issueBlock')sessionStorage.setItem('phase25.maturityFocus','gap');
      if(condition.kind==='revisionImpact')sessionStorage.setItem('phase25.maturityFocus','receipts');
      const id=options.find(id=>models[id]===model);
      if(id){
       sessionStorage.setItem('phase25.candidate',id);
       if(date)sessionStorage.setItem('phase25.issueDate',date);
      }
      sessionStorage.setItem('phase25.horizon',condition.horizon);
     };
    }
    actionLink(row,usesModel(condition.kind)?'발행 근거 확인 →':'시장 경로 확인 →',focusModel??condition.model,issueDate);
    if(result.otherHits?.length){
     const more=fold(row,'같은 조건에 도달한 다른 발행 '+result.otherHits.length+'건');
     for(const v of result.otherHits){
      const issue=issues.find(r=>r.symbol===v.symbol&&r.horizon===v.horizon&&r.date===v.date&&r.created===v.created&&r.lineup);
      const entry=el(more,'p');
      el(entry,'small','하단 추정 '+fmt(v.floor)+' · 이탈률 '+fmt(100*(v.floor-v.close)/v.floor)+'%');
      actionLink(entry,v.date+' 발행 확인 →',issue.model,v.date);
     }
    }
   }
   if(condition.kind==='event'&&hit){
    for(const item of news.filter(r=>r.date===condition.date&&(r.title+' '+r.body).includes(condition.word))){
     const match=fold(row,item.source+' · '+item.date+' · '+item.title);
     if(item.classification)el(match,'small',item.classification+(item.marketDay?' · 시장 기준일 '+item.marketDay:''));
     el(match,'p',item.body);
     if(item.url){
      const link=el(match,'a','출처 원문 →');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';
     }
    }
   }
   el(row,'button',condition.paused?'재개':'일시정지').onclick=()=>{condition.paused=!condition.paused;save();};
   el(row,'button','수정').onclick=()=>{
    editing=condition;kind.value=condition.kind;kind.onchange();symbol.value=condition.symbol;
    if(usesModel(condition.kind)){
     if(!groupKind(condition.kind)&&![...candidate.options].some(o=>o.value===condition.model))candidate.add(new Option(condition.model,condition.model));
     if(!groupKind(condition.kind))candidate.value=condition.model;
     term.value=condition.horizon;
    }
    word.value=condition.word;threshold.value=condition.threshold||'';
    if(condition.kind==='event'){day.value=condition.date;day.onchange();}
    submit.textContent='조건 수정 저장';cancel.hidden=false;kind.focus();
   };
   el(row,'button','삭제').onclick=()=>{if(editing===condition)resetEdit();conditions.splice(i,1);save();};
  });
 }
 function save(){localStorage.setItem(alertKey,JSON.stringify(conditions));refresh();}
 form.onsubmit=e=>{
  e.preventDefault();
  if(kind.value==='event'&&(!word.value.trim()||!day.value))return;
  const next={kind:kind.value,symbol:symbol.value,word:word.disabled?'':word.value.trim(),date:day.value,threshold:+threshold.value};
  if(usesModel(kind.value))Object.assign(next,{model:groupKind(kind.value)?null:candidate.value,horizon:+term.value});
  if(editing)Object.assign(editing,next);else conditions.push(next);
  resetEdit();save();
 };refresh();
}
