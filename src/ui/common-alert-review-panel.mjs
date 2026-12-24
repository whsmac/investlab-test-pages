import {demoPopupEnabled,setDemoPopupEnabled,withDemoPopupReceipts} from '../analysis/demo-popup-receipts.mjs';
import {appendNoticeLink,renderWarningSummary,renderGeneralHeadlines} from './common-warning-summary.mjs';
import {alertDisplay,createCommonAlertController,createAlertDemoAuthority,createWeeklyDemoReservations} from '../analysis/common-alert-review.mjs';
import {attachMarketEventReview,appendScheduleLineage} from './common-market-event-review-panel.mjs';
import {attachForecastChangeReview} from './common-forecast-change-review-panel.mjs';
import {attachScheduledEventReview} from './common-scheduled-event-review-panel.mjs';
import {attachWeeklyPreparation} from './common-weekly-preparation-panel.mjs';
import {attachRegimeContextReview} from './common-regime-context-panel.mjs';
const $=id=>document.getElementById(id),el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const trigger=$('commonAlertOpen'),status=$('commonAlertStatus');
let folded=null;
if(trigger&&status){
 trigger.onclick=()=>openReview();
 const allowed=new Set(['caEventReview','caRegimeContext','caScheduledEvents','caForecastChanges']);
 for(const button of document.querySelectorAll('button[data-alert-review]')){
  const id=button.dataset.alertReview;
  if(allowed.has(id))button.onclick=()=>openReview(id);
 }
}
// A reviewed local snapshot is displayed only for this dialog lifetime.
// It never enters the popup controller, weekly report or unread count.
export function openDirectionalReview(lines){
 if(!trigger||!status||!Array.isArray(lines)||!lines.length||!lines.every(x=>typeof x==='string'))return;
 return openReview('caDirectionalReview',lines);
}
export function openRegisteredSchedule(agenda){
 if(!trigger||!status||!agenda?.versions?.length)return;
 return openReview('caRegisteredSchedule',null,agenda);
}
function openReview(sectionId,directionalLines,agenda){
 if($('commonAlertDialog'))return;
 const dialog=el('dialog');dialog.id='commonAlertDialog';dialog.className='common-alert-dialog';dialog.setAttribute('aria-label','공통 알림');
 const title=el('h2','공통 알림 · 개발용 체험'),note=el('p','실제 시장 알림·로그인 상태·수신 설정은 미연결입니다. 아래는 합성 계정과 가상 정보만 사용하는 현재 화면의 체험입니다. 서버 전송은 없습니다. 상단에 접으면 이 페이지에서 체험을 이어갑니다. 닫으면 알림 내용과 개별 열람 상태가 초기화됩니다.');
 const close=el('button','닫기');close.type='button';const start=el('button','가상 알림 체험 시작');start.type='button';start.id='caStart';
 const workspace=el('div');workspace.hidden=true;
 const info=el('p');info.id='caInfo';info.setAttribute('role','status');
 const controls=el('div');controls.className='ca-controls';
 const buttons=[['caNews','일반 소식 추가'],['caWarning','경고 추가'],['caWorsen','당일 위험 변경'],['caNewRisk','다른 중요정보 추가'],['caRepeat','같은 알림 다시 수신'],['caReload','다른 화면 재접속 체험'],['caLate','오늘 밤 11시 59분 59초'],['caNext','다음 날 자정 체험'],['caSwitch','합성 계정 변경'],['caResolve','첫 시장 위험 해소']];
 for(const [id,label] of buttons){const b=el('button',label);b.id=id;b.type='button';controls.append(b);}
 const general=el('section');general.id='caHeadlines';general.hidden=true;
 const active=el('section');active.id='caActiveWarnings';active.hidden=true;
 const list=el('div');list.id='caList';
 const mail=el('details');mail.append(el('summary','주간 이메일 예약 체험 (실제 미발송)'));
 const opt=el('input');opt.type='checkbox';opt.id='caOptIn';const label=el('label','합성 계정 수신 동의 ');label.append(opt);const reserve=el('button','주간 예약 검토');reserve.id='caReserve';reserve.type='button';const mailInfo=el('p','실제 수신 설정과 무관합니다.');mailInfo.id='caMailInfo';mail.append(label,reserve,mailInfo);
 workspace.append(info,active,general,controls,list,mail);dialog.append(title,note,close,start,workspace);const onSchedule=attachMarketEventReview(dialog);attachForecastChangeReview(dialog);attachScheduledEventReview(dialog,onSchedule);attachWeeklyPreparation(dialog);attachRegimeContextReview(dialog);document.body.append(dialog);
 let user='A',clock='2026-12-14T03:00:00Z',version=1,rows=[],server=null,client=null,weekly=null,revision=0,popup=null,busy=false;
 const preferences=folded?.preferences??new Map();
 const settings=el('details');
 settings.id='caDisplaySettings';
 settings.append(el('summary','계정별 화면 알림 설정'));
 function option(id,caption){
  const label=el('label',caption),input=el('input');
  input.id=id;input.type='checkbox';label.prepend(input);settings.append(label);return input;
 }
 const news=option('caShowNews','일반 소식 받기 (목록과 미확인 건수)');
 const headlines=option('caShowTitles','일반 소식 제목을 상단에도 표시');
 settings.append(el('p','중요·경고는 계속 표시합니다. 중요 팝업은 한국시간 하루 한 번이며 주간보고서는 별도 동의 시 주 1회만 예약합니다. 실제 발송은 없습니다.'));
 const unreadOnly=el('input');unreadOnly.type='checkbox';unreadOnly.id='caUnreadOnly';
 const filter=el('label','미확인 알림만 보기');filter.prepend(unreadOnly);
 const fold=el('button','상단에 접기');fold.id='caFold';fold.type='button';
 const foldHint=el('p','접으면 이 페이지에서 체험 알림과 설정만 유지됩니다. 연결한 연구 파일은 다시 선택해야 합니다. 닫으면 체험이 종료됩니다.');
 workspace.prepend(fold,foldHint,settings);
 list.before(filter);
 function syncSettings(){
  const prefs=preferences.get(user);
  news.checked=prefs?.general??true;
  headlines.checked=prefs?.headlines??true;
  headlines.disabled=!news.checked;
  opt.checked=prefs?.weekly??false;
  unreadOnly.checked=false;
 }
 function saveSettings(){
  preferences.set(user,{general:news.checked,headlines:headlines.checked,weekly:opt.checked});
  headlines.disabled=!news.checked;
 }
 news.onchange=headlines.onchange=()=>{saveSettings();void refresh();};
 unreadOnly.onchange=()=>void refresh();
 let folding=false;
 fold.onclick=()=>{
  if(busy||popup)return;
  folding=true;
  dialog.close();
 };

 function notice(v,st='active'){return {id:'fixture-market',version:v,priority:'important',status:st,publishedAt:clock,title:st==='resolved'?'가상 위험 해소':'가상 중요 시장정보 v'+v,body:'설명용 가상 자료 · 실제 경보 아님',module:'08'};}
 function updateHeader(v){trigger.textContent='알림 · 체험 '+v.unreadCount+'건';status.textContent='가상 활성 중요·경고 '+v.warnings.length+'건 · 실제 미연결';}
 function connect(){syncSettings();client?.close();const u=user;client=createCommonAlertController(server,{userId:u,isCurrent:()=>dialog.open&&user===u});}
 async function refresh(){if(busy)return;busy=true;
  fold.disabled=news.disabled=unreadOnly.disabled=headlines.disabled=true;
  $('caSwitch').disabled=true;
  const g=revision;try{
  const raw=await client.refresh();if(g!==revision||!dialog.open)return;
  const v=alertDisplay(raw,{general:news.checked,headlines:headlines.checked,unreadOnly:unreadOnly.checked});
  updateHeader(v);
  info.textContent='합성 계정 '+user+' · KST '+v.day+' '+new Date(Date.parse(clock)+9*3600000).toISOString().slice(11,19)+' · 미확인 '+v.unreadCount+'건 · 활성 중요·경고 '+v.warnings.length+'건';
  $('caRepeat').disabled=!rows.length;
  renderWarningSummary(active,v);renderGeneralHeadlines(general,{latest:v.headlineRows});
  list.replaceChildren(el('h3','최신 알림 목록과 이전 버전'));
  if(v.hiddenGeneral)list.append(el('p','설정으로 숨긴 일반 소식 '+v.hiddenGeneral+'건 · 열람 상태 유지'));
  for(const n of v.latest){
   const a=el('article');
   a.dataset.noticeId=n.id;
   const [latest,...previous]=v.history.get(n.id);
   a.append(el('strong',n.title),el('p',(n.status==='active'?'활성 · ':'해소 · ')+n.body),
    el('p','버전 '+n.version+' · '+n.publishedAt+' · '+(latest.read?'열람 완료':'미열람')));
   const read=el('button','개별 열람 확인');
   read.type='button';read.disabled=latest.read;
   read.onclick=async()=>{try{await client.read(n.id,n.version);await refresh();}catch{info.textContent='열람 확인 실패';}};
   a.append(read);
   appendNoticeLink(a,n);
   if(previous.length){
    const older=el('details');
    older.append(el('summary','이전 버전 '+previous.length+'건 · 현재 창'));
    for(const prior of previous){
     const item=el('section');
     item.append(el('h4',prior.title+' · 버전 '+prior.version),
      el('p',prior.publishedAt+' · '+(prior.status==='active'?'당시 활성':'당시 해소')+' · '+(prior.read?'열람 완료':'미열람')),
      el('p',prior.body));
     appendNoticeLink(item,prior);
     older.append(item);
    }
    older.append(el('p','링크는 현재 모듈로 이동합니다. 당시 예측 원본은 연결되지 않았습니다.'));
    a.append(older);
   }
   list.append(a);
  }
  if(!v.latest.length)list.append(el('p',unreadOnly.checked?'미확인 알림 없음':'표시할 가상 알림 없음'));
  if(v.popup.length){
   popup=el('dialog');popup.id='caDailyPopup';popup.className='common-alert-dialog';popup.setAttribute('aria-label','중요 시장정보 팝업 체험');popup.append(el('h2','중요 시장정보 · 하루 1회 체험'));
   for(const n of v.popup)popup.append(el('p',n.title+' · '+n.body));
   const ack=el('button','확인 / 닫기');ack.id='caAck';ack.type='button';popup.append(ack);document.body.append(popup);
   const c=client,p=popup;
   ack.onclick=()=>p.close();p.addEventListener('close',async()=>{p.remove();popup=null;try{await c.ack(v.day);}catch{}},{once:true});p.showModal();
  }
 }catch{
   if(dialog.open){
    list.replaceChildren();active.replaceChildren();general.replaceChildren();
    trigger.textContent='알림 · 미연결';status.textContent='실제 알림 미연결';
    info.textContent='체험 연결 확인 실패 · 창을 닫고 다시 시작하세요.';
   }
  }finally{
   busy=false;
   fold.disabled=news.disabled=unreadOnly.disabled=false;
   headlines.disabled=!news.checked;
   if(dialog.open)$('caSwitch').disabled=false;
  }
 }
 const keep=el('input');keep.type='checkbox';keep.id='caKeepDay';
 const keepLabel=el('label',' 이 브라우저에서 합성 계정 A·B의 마지막 팝업 표시일과 확인 상태 유지');
 keepLabel.prepend(keep);
 const forget=el('button','가상 팝업 기록 삭제');forget.type='button';forget.id='caForgetDay';
 const mode=el('p');mode.id='caDayMode';mode.setAttribute('role','status');
 start.before(keepLabel,forget,mode);
 function syncMode(){
  try{
   keep.checked=demoPopupEnabled(window.localStorage);
   forget.disabled=!keep.checked;
   keep.disabled=keep.checked||!navigator.locks;
   mode.textContent=keep.checked?'기록 유지 중 · 모의 날짜가 같거나 이전이면 다시 표시하지 않습니다. 초기화하려면 기록을 삭제하세요.':
    navigator.locks?'기본은 창을 닫으면 초기화됩니다. 유지 선택 시 같은 브라우저의 다른 탭에도 적용됩니다.':'이 브라우저는 탭 간 기록 유지를 지원하지 않습니다.';
  }catch{keep.disabled=true;forget.disabled=true;mode.textContent='기기 기록 접근 불가 · 현재 창에서만 체험합니다.';}
 }
 syncMode();
 forget.onclick=async()=>{
  if(server||busy)return;
  busy=true;
  try{await setDemoPopupEnabled(window.localStorage,navigator.locks,false);syncMode();}
  catch{mode.textContent='가상 팝업 기록 삭제 실패';}
  finally{busy=false;}
 };
 start.onclick=async()=>{
  if(server||busy)return;
  busy=true;
  try{
   let persistent=keep.checked;
   if(!persistent&&!keep.disabled)persistent=demoPopupEnabled(window.localStorage);
   const demo=createAlertDemoAuthority({now:clock,notices:[]});
   if(persistent){
    await setDemoPopupEnabled(window.localStorage,navigator.locks,true);
    if(!dialog.open)return;
    server=withDemoPopupReceipts(demo,window.localStorage,navigator.locks);
    mode.textContent='브라우저에 합성 계정별 마지막 표시일·확인 상태만 유지합니다. 삭제는 창을 닫고 다시 열어 선택하세요.';
   }else server=demo;
   keepLabel.hidden=forget.hidden=true;
   weekly=createWeeklyDemoReservations();workspace.hidden=false;start.hidden=true;connect();
  }catch{mode.textContent='기록 유지 확인 실패 · 체험 시작 보류. 기록 삭제 또는 브라우저 설정을 확인하세요.';return;}
  finally{busy=false;}
  void refresh();
 };
 function addExample(id,priority,title,module){
  if(busy)return;
  const v=rows.filter(n=>n.id===id).length+1;
  rows.push({...notice(v),id,priority,title:title+' v'+v,module});
  server.setNotices(rows);
  void refresh();
 }
 $('caNews').onclick=()=>addExample('fixture-news','general','가상 기관 소식','14');
 $('caWarning').onclick=()=>addExample('fixture-watch','warning','가상 시장 이벤트 경고','11');
 $('caNewRisk').onclick=()=>addExample('fixture-other','important','가상 신규 중요정보','10');
 $('caWorsen').onclick=()=>{if(busy)return;rows.push(notice(version++));server.setNotices(rows);void refresh();};
 $('caRepeat').onclick=()=>{
  if(busy||!rows.length)return;
  server.setNotices([...rows,rows.at(-1)]);
  void refresh();
 };
 $('caReload').onclick=()=>{if(busy)return;revision++;connect();void refresh();};
 function advanceToBoundary(offset){
  if(busy)return;
  const kstDay=86400000,zone=9*3600000;
  const midnight=(Math.floor((Date.parse(clock)+zone)/kstDay)+1)*kstDay-zone;
  clock=new Date(midnight+offset).toISOString();
  server.setNow(clock);
  void refresh();
 }
 $('caLate').onclick=()=>advanceToBoundary(-1000);
 $('caNext').onclick=()=>advanceToBoundary(0);
 $('caSwitch').onclick=()=>{if(busy)return;revision++;user=user==='A'?'B':'A';mailInfo.textContent='합성 계정 변경 · 실제 미발송';connect();void refresh();};
 $('caResolve').onclick=()=>{if(busy)return;rows.push(notice(version++,'resolved'));server.setNotices(rows);void refresh();};
 opt.onchange=()=>{saveSettings();mailInfo.textContent='합성 수신 설정만 변경 · 실제 미발송';};
 reserve.onclick=()=>{try{const r=weekly.reserve({userId:user,now:clock,scheduledAt:'2026-12-14T00:00:00Z',optedIn:opt.checked,report:{id:'synthetic-weekly',version:1,asOf:clock,latestMarketReview:'insufficient'}});mailInfo.textContent=r.reserve?'가상 예약 기록 생성 · 실제 발송 없음':({ 'not-opted-in':'수신 미동의 · 예약 차단','already-reserved-or-uncertain':'동일 주간 중복 예약 차단','not-due':'가상 예약 기준 주간 아님'}[r.reason]??'가상 예약 보류')+' · 실제 발송 없음';}catch{mailInfo.textContent='가상 예약 검증 실패';}};
 close.onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{
  revision++;client?.close();popup?.remove();dialog.remove();
  if(folding){
   folded={user,clock,version,rows,server,weekly,preferences};
   trigger.title='체험 알림 목록 다시 열기';
   trigger.focus();
  }else{
   trigger.removeAttribute('title');
   trigger.textContent='알림 · 미연결';status.textContent='실제 알림 미연결';
  }
 },{once:true});
 dialog.showModal();
 if(folded){
  ({user,clock,version,rows,server,weekly}=folded);
  folded=null;
  trigger.removeAttribute('title');
  keepLabel.hidden=forget.hidden=start.hidden=true;
  workspace.hidden=false;
  mode.textContent='이 페이지에서 접어 둔 체험 알림입니다.';
  connect();void refresh();
 }
 if(agenda){
  const candidate=el('details'),latest=agenda.versions.at(-1);
  candidate.id='caRegisteredSchedule';
  candidate.style.overflowWrap='anywhere';
  const time=latest.scheduledAt;
  const state=latest.status==='cancelled'?'일정 취소':!time?'예정 시각 미확인':
   Date.parse(time)<Date.parse(agenda.asOf)?'예정 시각 경과':'발표 예정';
  const kst=time?new Date(Date.parse(time)+9*3600000).toISOString().slice(11,19):'';
  candidate.append(el('summary','14번 사전등록 일정 · '+state),
   el('p',(agenda.classification==='synthetic'?'모의 자료':'사용자 입력')+' · 조회 기준 '+agenda.asOf),
   el('h3',latest.title+' · v'+latest.version),
   el('p','한국시간 '+latest.scheduledDate+' '+kst+' · 기록 '+latest.recordedAt),
   el('p','사건 '+agenda.eventId+' · 등록 당시 v'+agenda.registeredVersion+' · 발표 직전 '+(agenda.preReleaseVersion?'v'+agenda.preReleaseVersion:'미확인')),
   el('p','출처 '+latest.sourceUrl),
   el('p','선택한 사건의 당시 일정만 표시합니다. 실제 발표·최초 가용 시각은 미검증이며 알림을 발행하지 않습니다.'));
  appendScheduleLineage(candidate,agenda.versions);
  start.before(candidate);
 }
 if(directionalLines){
  const candidate=el('details');candidate.id='caDirectionalReview';
  candidate.style.overflowWrap='anywhere';
  candidate.append(el('summary','급등·급락 사전 연구 · 실제 경보 아님'));
  for(const text of directionalLines)candidate.append(el('p',text));
  start.before(candidate);
 }
 const target=sectionId&&dialog.querySelector('#'+sectionId);
 if(target){
  target.open=true;
  const back=el('button','검토 닫고 돌아가기');back.type='button';back.id='caReviewBack';
  back.onclick=()=>dialog.close();target.append(back);
  const heading=target.querySelector('summary');
  heading.focus();heading.scrollIntoView({block:'start'});
 }else close.focus();
 return dialog;
};
