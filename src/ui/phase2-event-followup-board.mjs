import {followupPath} from '../analysis/phase2-event-discovery.mjs';
import {compareEventCalendars,reviewEventSessions,isScheduled,alignedEventSamples,followupSince} from '../analysis/phase2-event-session-review.mjs';
import {MAX_SESSION_FILE_BYTES} from '../analysis/phase2-forecast-local-sessions.mjs';
import {researchObservationPeriod} from './phase2-research-display.mjs';
import {followupBoard} from '../analysis/phase2-event-followup-board.mjs';

function add(root,tag,text=''){
 const el=document.createElement(tag);
 el.textContent=text;
 root.append(el);
 return el;
}
const sessionStatus={
 aligned:'입력 거래일 일치',missing:'거래일 종가 누락',closed:'목록상 휴장일에 종가 존재',
 outside:'거래일 자료 범위 밖',incomplete:'목표일까지 거래일 목록 부족',pending:'관측 기준일 미도래',
 checkpoint:'기존 거래소 기록과 충돌',conflict:'사건 또는 후속 계산 대조 보류'
};
function mountSessionReview(box,board,rows,through,onChange){
 const panel=add(box,'details');panel.dataset.eventSessions=board.ticker;
 add(panel,'summary','거래일 목록으로 후속 구간 대조');
 add(panel,'p','예측성과에서 사용하는 '+(board.ticker==='NDX'?'NASDAQ':'NYSE')+' 거래일 JSON 파일을 이 화면에서만 읽습니다. 관측 수 기준 집계는 유지하며 일치 여부가 공식 거래일 검증을 뜻하지 않습니다.');
 const consentLabel=add(panel,'label',' 자료 이용조건과 거래일 범위 확인');
 const consent=document.createElement('input');consent.type='checkbox';consentLabel.prepend(consent);
 const file=add(add(panel,'label',' 거래일 JSON '),'input');file.type='file';file.accept='.json';file.disabled=true;file.style.maxWidth='100%';
 const clear=add(panel,'button','거래일 대조 지우기');clear.type='button';
 const status=add(panel,'p','거래일 미연결');status.setAttribute('role','status');
 let version=0;
 function reset(){
  version++;file.value='';file.disabled=!consent.checked;
  status.textContent='거래일 미연결';onChange(null);
 }
 clear.onclick=()=>{consent.checked=false;reset();};
 consent.onchange=reset;
 file.onchange=async()=>{
  const token=++version,f=file.files[0];
  onChange(null);status.textContent='거래일 확인 중';
  try{
   if(!f||!consent.checked||f.size>MAX_SESSION_FILE_BYTES)throw Error();
   const packet=JSON.parse(await f.text());
   if(token!==version||!box.isConnected)return;
   // Compare both calendar versions at the same horizon without extending the price input.
   const agendaThrough=packet.through>through?packet.through:through;
   const options={consent:consent.checked,asOf:new Date().toISOString(),through,agendaThrough};
   const result=reviewEventSessions(board,rows,packet,options);
   status.textContent=result.exchange+' · '+result.sourceRef+' · 확보 '+result.capturedAt+' · 선언 '+result.from+' ~ '+result.through+' · 종가 기준 '+result.priceLimit+' · 대조 기준 '+result.limit+' · 공식 검증 전';
   onChange(result,options);
  }catch{
   if(token===version){file.value='';status.textContent='대조 보류 · 거래소, 파일 형식, 날짜와 크기(512KB 이하)를 확인하세요.';}
  }
 };
}
const sinceKeys=['existing','recent','dueHeld'];
function showFollowupSince(root,board,calendar,samples,onChange,choose){
 const panel=add(root,'details');panel.dataset.followupSince='';
 add(panel,'summary','이전 기준일 이후의 후속 결과');
 add(panel,'p','이전 기준일 다음 날부터 대조 기준일까지 목록상 목표일이 있는 결과만 셉니다. 기존·이후 발생 사건은 거래일 일치 기준입니다. 실제 발표일이나 지난 조회 때의 보유 자료를 복원하지 않습니다.');
 const date=add(add(panel,'label','이전 기준일 '),'input');
 date.type='date';date.min=calendar.from;date.style.minHeight='44px';
 date.max=new Date(Date.parse(calendar.limit)-86400000).toISOString().slice(0,10);
 date.value=board.scopeEnd>=date.min&&board.scopeEnd<=date.max?board.scopeEnd:date.max;
 const status=add(panel,'p');status.setAttribute('role','status');
 const view=add(panel,'div');
 function draw(){
  view.replaceChildren();
  const result=followupSince(board,calendar,samples,date.value);
  onChange(result);
  if(!result){
   status.textContent=date.max<date.min?'거래일 목록에 비교할 이전 기간이 없습니다.':date.min+' ~ '+date.max+' 사이의 이전 기준일을 선택하세요.';
   return;
  }
  status.textContent=result.after+' 이후 ~ '+result.through+' · 기존 사건 '+result.existing+'건 · 이후 발생 사건 '+result.recent+'건 · 기간 간 중복 제외';
  add(view,'p','목표일 도래 사건 '+result.dueEvents+'건 · 일치만 '+result.readyOnly+'건 · 일치와 보류 모두 '+result.mixed+'건 · 보류만 '+result.heldOnly+'건').dataset.dueEvents='';
  add(view,'p','보류 '+result.heldWindows+'개 구간 · 목표일이 불명확하거나 아직 오지 않은 구간은 제외합니다. 보류 구간의 수익률은 표시하지 않습니다.');
  for(const [j,p] of result.periods.entries()){
   const line=add(view,'div');
   add(line,'p',researchObservationPeriod(p.sessions)+' · 기존 사건 '+p.existing.size+'건 · 이후 발생 사건 '+p.recent.size+'건 · 도래 후 보류 '+p.dueHeld.size+'건');
   for(const [key,label] of [['existing','기존 사건'],['recent','이후 발생 사건'],['dueHeld','도래 후 보류']]){
    if(!p[key].size)continue;
    const b=add(line,'button',researchObservationPeriod(p.sessions)+' · '+label+' 보기');
    b.type='button';b.style.minHeight='44px';b.dataset.sincePeriod=p.sessions;b.dataset.sinceGroup=key;
    b.onclick=()=>choose(j,key);
   }
  }
 }
 date.oninput=draw;draw();
}
function dateDifference(d){
 return d.date+' · '+(d.side==='current'?'현재 목록에만 있음':'이전 목록에만 있음')+(d.future?' · 대조 기준일 이후':'');
}
function showChangedDates(root,x){
 if(!x.commonRange){
  add(root,'p','두 파일의 선언 기간이 겹치지 않아 거래일 자체의 변경 여부는 알 수 없습니다.');
  return;
 }
 const current=x.dates.filter(d=>d.side==='current').length;
 add(root,'p','공통 기간 '+x.commonRange.from+' ~ '+x.commonRange.through+' · 현재 목록에만 '+current+'일 · 이전 목록에만 '+(x.dates.length-current)+'일 · 이 중 대조 기준일 이후 '+x.dates.filter(d=>d.future).length+'일');
 add(root,'p','공통 기간 밖은 거래일 변경으로 세지 않습니다. 두 목록의 차이는 실제 휴장 여부를 증명하지 않습니다.');
 if(!x.dates.length)return;
 const panel=add(root,'details');panel.dataset.changedDates='';
 add(panel,'summary','공통 기간에서 서로 다른 날짜 '+x.dates.length+'일');
 const list=add(panel,'div'),more=add(panel,'button','다른 날짜 더 보기');
 more.type='button';more.style.minHeight='44px';
 let offset=0;
 more.onclick=()=>{
  const end=Math.min(x.dates.length,offset+30);
  while(offset<end)add(list,'p',dateDifference(x.dates[offset++]));
  more.hidden=offset===x.dates.length;
 };
 more.onclick();
}
const membershipLabels={common:'6개 기간 공통',disjointReturns:'수익률 비중복',disjointPrices:'종가 비중복'};
function showMembership(root,comparison,choose){
 const section=add(root,'details');section.dataset.calendarMembership='';
 add(section,'summary','거래일 목록에 따른 통계 표본 변경');
 add(section,'p','60번째 관측까지 같은 사건으로 비교합니다. 다른 사건이 먼저 선택되면 이 사건의 날짜가 그대로여도 비중복 표본에서 빠질 수 있습니다.');
 for(const [key,title] of Object.entries(membershipLabels)){
  const x=comparison.membership[key],joined=[...x.changes.values()].filter(r=>r.joined).length;
  add(section,'p',title+' · 이전 '+x.before+'건 → 현재 '+x.after+'건 · 편입 '+joined+'건 · 제외 '+(x.changes.size-joined)+'건');
  if(!x.changes.size)continue;
  const button=add(section,'button',title+' 변경 사건 보기');
  button.type='button';button.style.minHeight='44px';
  button.onclick=()=>choose(comparison.periods.length-1,'membership-'+key);
 }
}
function showCalendarChanges(root,board,rows,current,options,choose,onChange){
 const panel=add(root,'details');panel.dataset.calendarChanges='';
 add(panel,'summary','이전 거래일 목록과 후속 결과 대조');
 add(panel,'p','같은 거래소의 이전 거래일 JSON을 선택하세요. 현재 사건과 종가를 그대로 두고 거래일 목록만 바꿔 봅니다. 실제 과거의 결과나 공식 거래소 정정을 뜻하지 않습니다.');
 const file=add(add(panel,'label','이전 목록 선택 '),'input');file.type='file';file.accept='.json';file.style.maxWidth='100%';
 const clear=add(panel,'button','이전 목록 지우기');clear.type='button';clear.style.minHeight='44px';
 const status=add(panel,'p');status.setAttribute('role','status');
 const results=add(panel,'div');
 let version=0;
 function reset(){
  version++;file.value='';results.replaceChildren();status.textContent='';onChange(null);
 }
 clear.onclick=reset;
 file.onchange=async()=>{
  const f=file.files[0];reset();const token=version;
  if(!f)return;
  try{
   if(f.size>MAX_SESSION_FILE_BYTES)throw Error();
   const raw=await f.text();
   if(token!==version||!panel.isConnected)return;
   const x=compareEventCalendars(board,rows,current,JSON.parse(raw),options);
   onChange(x);
   status.textContent='달라진 사건 '+x.events+'건 · 기간별 합계 '+x.total+'건';
   add(results,'p','이전 자료 '+x.sourceRef+' · 확보 '+x.capturedAt+' · '+x.from+' ~ '+x.through);
   showChangedDates(results,x);
   showMembership(results,x,choose);
   add(results,'p','목표일 이동은 두 목록에 목표일이 모두 있는 경우만 세며 다른 항목과 겹칠 수 있습니다.');
   for(const [i,p] of x.periods.entries()){
    if(!p.changes.size)continue;
    const counts=p.counts;
    add(results,'p',researchObservationPeriod(p.sessions)+' · 새로 일치 '+counts.gained+'건 · 일치 해제 '+counts.lost+'건 · 기타 변경 '+counts.other+'건 · 목표일 이동 '+counts.shifted+'건');
    const b=add(results,'button',researchObservationPeriod(p.sessions)+' · 변경 '+p.changes.size+'건 보기');
    b.type='button';b.dataset.changedPeriod=p.sessions;b.style.minHeight='44px';
    b.onclick=()=>choose(i,'calendarChanged');
   }
  }catch{
   if(token===version&&panel.isConnected)status.textContent='이전 목록 대조 보류 · 거래소, 확보 시각, 형식과 크기를 확인하세요.';
  }
 };
}
function showAlignedSamples(box,samples,fmt,choose){
 const panel=add(box,'details');panel.dataset.alignedSamples='';
 add(panel,'summary','같은 사건으로 6개 기간 비교 · 공통 '+samples.common.size+'건');
 add(panel,'p','기간별 표본은 해당 기간의 거래일이 입력 목록과 일치한 사건입니다. 공통 표본은 6개 기간이 모두 일치한 사건입니다. 최근 사건은 긴 기간의 관측이 끝나지 않아 빠질 수 있습니다. 같은 날의 여러 신호는 각각 세며 독립 사건 수를 뜻하지 않습니다.');
 add(panel,'p','공통 사건에서 60번째 관측이 먼저 끝나는 순으로 선택해 6개 기간에 같은 사건을 사용합니다. 종료일이 같으면 목록 순서를 따릅니다. 수익률 비중복은 직전 종료일에 시작할 수 있고 종가 비중복은 그 다음부터 가능합니다. 사건 원인의 독립성은 미확인입니다.');
 for(const [j,p] of samples.periods.entries()){
  const group=add(panel,'section');group.dataset.samplePeriod=p.sessions;
  add(group,'h4',researchObservationPeriod(p.sessions));
  for(const [key,label] of [['all','기간별'],['common','공통'],['disjointReturns','수익률 비중복'],['disjointPrices','종가 비중복']]){
   const a=p[key];
   if(!a.n){add(group,'p',label+' 표본 없음');continue;}
   add(group,'p',label+' '+a.n+'건 · 수익률 중앙값 '+fmt(a.medianReturn)+'% · 최대 낙폭 중앙값 '+fmt(a.medianDrawdown)+'% · 상승 '+a.up+'건 · 보합 '+a.flat+'건 · 하락 '+a.down+'건');
   const b=add(group,'button',label+' 사건 보기');
   b.type='button';b.style.minHeight='44px';
   b.onclick=()=>choose(j,key==='all'?'alignedOnly':key==='common'?'commonOnly':key);
  }
 }
}
export function mountFollowupBoard(root,events,rows,options,{indexLabel,typeLabel,show,fmt}){
 if(!events.some(e=>e.follow?.some(f=>f.sessions===1)))return;
 const box=add(root,'details');
 box.dataset.followupBoard=options.ticker;
 box.style.overflowWrap='anywhere';
 add(box,'summary',indexLabel(options.ticker)+' · 목록 전체 후속 관측 현황');
 box.ontoggle=()=>{
  if(!box.open||box.childElementCount>1)return;
  const board=followupBoard(events,rows,options);
  add(box,'p','일별 후속 관측 대상 '+board.total+'건 · 그 외 '+board.other+'건 제외. 같은 날의 여러 신호도 각각 셉니다. 입력 관측 수이며 공식 거래일은 미확인입니다.');
  if(board.repeated)add(box,'p','동일 사건 ID 반복 입력 '+board.repeated+'건을 별도 집계하지 않았습니다. 사건 정보나 기간별 계산이 일치하지 않으면 대조를 보류합니다.');
  add(box,'p','사건 탐색 종료일 '+board.scopeEnd+' · 마지막 입력일 '+board.last+' · 각 사건의 시작 신호일 기준입니다. 종료일 이후 결과는 사후 자료입니다.');
  for(const {sessions,counts:c} of board.periods){
   add(box,'p',researchObservationPeriod(sessions)+' · 완료 '+c.completed+'건 · 대기 '+c.pending+'건 · 공백 '+c.gap+'건 · 대조 보류 '+c.unmatched+'건').dataset.followupPeriod=sessions;
  }
  let calendar=null,comparison=null,since=null,samples=null,chosenDate=null,blocker=null;
  const agenda=add(box,'div');
  agenda.dataset.followupSchedule=board.ticker;
  const sampleRoot=add(box,'div');
  mountSessionReview(box,board,rows,options.through,(result,sessionOptions)=>{
   comparison=null;
   calendar=result;samples=result?alignedEventSamples(board,result):null;chosenDate=null;blocker=null;
   agenda.replaceChildren();
   sampleRoot.replaceChildren();
   since=null;
   const choose=(i,key)=>{
    period.selectedIndex=i;filter.value=key;render();status.focus();
   };
   if(samples)showAlignedSamples(sampleRoot,samples,fmt,choose);
   for(const item of filter.querySelectorAll('[data-calendar]'))item.remove();
   if(!filter.value)filter.value='all';
   if(calendar){
    const reasons=new Map();
    for(const [i,p] of calendar.periods.entries()){
     for(const c of p.checks){
      if(c.state==='aligned'||isScheduled(c,calendar.limit))continue;
      const key='held-'+c.state;
      if(!reasons.has(key))reasons.set(key,new Map());
      const counts=reasons.get(key);
      counts.set(i,(counts.get(i)??0)+1);
     }
    }
    for(const [key,label] of Object.entries(calendarFilters)){
     if(key.startsWith('held-')&&!reasons.has(key))continue;
     if(key==='target'&&!calendar.targets.length)continue;
     if(key==='blocker'&&!calendar.blockers.length)continue;
     const item=new Option(label,key);
     item.dataset.calendar='true';
     filter.add(item);
    }
    showFollowupSince(sampleRoot,board,calendar,samples,value=>{
     since=value;
     for(const key of sinceKeys)filter.querySelector('option[value="'+key+'"]').disabled=!value;
     if(sinceKeys.includes(filter.value)){
      if(!value)filter.value='all';
      render();
     }
    },choose);
    const changed=filter.querySelector('option[value="calendarChanged"]');
    const membershipOptions=Object.keys(membershipLabels).map(key=>filter.querySelector('option[value="membership-'+key+'"]'));
    for(const opt of membershipOptions)opt.disabled=true;
    changed.disabled=true;
    showCalendarChanges(sampleRoot,board,rows,calendar,sessionOptions,choose,value=>{
     comparison=value;changed.disabled=!value?.total;
     for(const opt of membershipOptions)opt.disabled=!value?.membership[opt.value.slice(11)].changes.size;
     if(!value&&(filter.value==='calendarChanged'||filter.value.startsWith('membership-')))filter.value='all';
     render();
    });
    const s=calendar.schedule;
    add(agenda,'p','6개 기간 합계 · 사건별로 기간마다 한 번씩 집계 · 거래일 일치 '+s.aligned+'건 · 관측 예정 '+s.scheduled+'건 · 확인 필요 '+s.held+'건');
    if(calendar.limit>calendar.priceLimit){
     const elapsed=followupSince(board,calendar,samples,calendar.priceLimit);
     if(elapsed?.heldWindows){
      const text=add(agenda,'p','종가 기준일 이후 '+calendar.limit+'까지 목표일이 지난 사건 '+elapsed.dueEvents+'건 · 기간별 확인 필요 '+elapsed.heldWindows+'건. 거래일 목록과 종가를 확인하기 전에는 성과에 포함하지 않습니다.');
      text.dataset.elapsedHolds='';
     }
    }
    if(s.next)add(agenda,'p','대조 기준일 이후 첫 목표일 '+s.next+' · '+s.nextCount+'건 · 입력 목록 기준이며 자동 실행되지 않습니다.');
    if(calendar.targets.length){
     const dates=add(agenda,'details');
     add(dates,'summary','목표일별 후속 연구 보기 · '+calendar.targets.length+'일');
     add(dates,'p','거래일 일치와 관측 예정만 포함합니다. 같은 날에 여러 기간이 끝나면 기간별로 나눠 셉니다.');
     const picker=add(add(dates,'label','목표일 선택 '),'select');
     picker.dataset.targetDate='';
     for(const t of calendar.targets)picker.add(new Option(t.date+' · '+(t.state==='aligned'?'거래일 일치':'관측 예정')+' '+t.count+'건',t.date));
     picker.value=s.next??calendar.targets.at(-1).date;
     const links=add(dates,'div');
     picker.onchange=()=>{
      links.replaceChildren();
      const t=calendar.targets[picker.selectedIndex];
      for(const [n,count] of Object.entries(t.periods)){
       const button=add(links,'button',researchObservationPeriod(Number(n))+' · '+count+'건 보기');
       button.type='button';button.style.minHeight='48px';
       button.onclick=()=>{
        chosenDate=t.date;period.value=n;filter.value='target';render();status.focus();
       };
      }
      chosenDate=t.date;
      if(filter.value==='target')render();
     };
     picker.onchange();
    }
    if(calendar.blockers.length){
     const pane=add(agenda,'details');pane.dataset.sessionBlockers='';
     add(pane,'summary','문제 날짜별 영향 보기 · 날짜와 사유 '+calendar.blockers.length+'개');
     add(pane,'p','입력 거래일 대조에서 날짜가 확인된 보류만 표시합니다. 같은 사건이 여러 기간에 걸리면 사건은 한 번만 셉니다. 공식 휴장 판정은 아닙니다.');
     const picker=add(add(pane,'label','문제 날짜·사유 '),'select');
     picker.style.cssText='min-height:48px;max-width:100%;font-size:17px';
     for(const b of calendar.blockers)picker.add(new Option(b.date+' · '+sessionStatus[b.state]));
     const links=add(pane,'div');
     picker.onchange=()=>{
      blocker=calendar.blockers[picker.selectedIndex];
      links.replaceChildren();
      add(links,'p',blocker.date+' · '+sessionStatus[blocker.state]+' · 사건 '+blocker.events+'건 · 기간별 합계 '+blocker.count+'건');
      for(const [n,count] of Object.entries(blocker.periods)){
       const btn=add(links,'button',researchObservationPeriod(Number(n))+' · '+count+'건 보기');
       btn.type='button';btn.style.minHeight='48px';
       btn.onclick=()=>{period.value=n;filter.value='blocker';render();status.focus();};
      }
      if(filter.value==='blocker')render();
     };
     picker.onchange();
    }
    if(reasons.size){
     const details=add(agenda,'details');
     details.dataset.heldReasons='';
     add(details,'summary','보류 사유별로 보기 · '+s.held+'건');
     for(const [key,counts] of reasons){
      add(details,'p',calendarFilters[key]+' · '+[...counts.values()].reduce((a,b)=>a+b,0)+'건');
      for(const [i,count] of counts){
       const link=add(details,'button',researchObservationPeriod(calendar.periods[i].sessions)+' · '+count+'건');
       link.type='button';link.style.minHeight='44px';
       link.setAttribute('aria-label',calendarFilters[key]+' · '+link.textContent);
       link.onclick=()=>{period.selectedIndex=i;filter.value=key;render();status.focus();};
      }
     }
    }
    for(const [i,p] of calendar.periods.entries()){
     for(const [key,label] of [['next','첫 목표일'],['scheduled','관측 예정'],['held','확인 필요']]){
      const count=p.checks.filter(c=>matches(c,key)).length;
      if(!count)continue;
      const link=add(agenda,'button',researchObservationPeriod(p.sessions)+' · '+label+' '+count+'건');
      link.type='button';link.style.minHeight='44px';
      link.onclick=()=>{period.selectedIndex=i;filter.value=key;render();status.focus();};
     }
    }
   }
   render();
  });
  function matches(c,key,index){
   if(key.startsWith('membership-'))return comparison?.membership[key.slice(11)].changes.has(index);
   if(key==='calendarChanged')return comparison?.periods[period.selectedIndex].changes.has(index);
   if(sinceKeys.includes(key))return since?.periods[period.selectedIndex][key].has(index);
   if(Object.hasOwn(samples.cohorts,key))return samples.cohorts[key].included.has(index);
   if(key==='alignedOnly')return samples.ready[period.selectedIndex].has(index);
   if(key==='commonOnly')return samples.common.has(index);
   const scheduled=isScheduled(c,calendar.limit);
   if(key.startsWith('held-'))return !scheduled&&key==='held-'+c.state;
   if(key==='blocker')return blocker&&c.date===blocker.date&&c.state===blocker.state;
   if(key==='target')return (scheduled||c.state==='aligned')&&c.target===chosenDate;
   if(key==='next')return scheduled&&c.target===calendar.schedule.next;
   return key==='scheduled'?scheduled:!scheduled&&c.state!=='aligned';
  }
  const period=add(add(box,'label','후속 기간 '),'select');
  for(const p of board.periods)period.add(new Option(researchObservationPeriod(p.sessions),String(p.sessions)));
  const filter=add(add(box,'label','표시 대상 '),'select');
  const titles={completed:'완료',pending:'대기',gap:'자료 공백',unmatched:'대조 보류'};
  for(const [value,label] of Object.entries({all:'전체',latest:'마지막 입력일 완료',afterScope:'탐색 종료일 이후 완료',...titles}))filter.add(new Option(label,value));
  const status=add(box,'p'),list=add(box,'div'),more=add(box,'button','후속 결과 더 보기');
  status.setAttribute('role','status');more.type='button';
  const calendarFilters={calendarChanged:'거래일 목록에 따른 변경',dueHeld:'목표일 도래 후 보류',disjointReturns:'60구간 수익률 비중복',disjointPrices:'60구간 종가 비중복',existing:'이전 기준일까지 발생한 사건의 후속 결과',recent:'이전 기준일 이후 발생한 사건의 후속 결과',alignedOnly:'기간별 일치 사건',commonOnly:'6개 기간 공통 사건',blocker:'선택 문제 날짜',target:'선택 목표일',next:'첫 목표일',scheduled:'관측 예정',held:'확인 필요'};
  for(const [key,label] of Object.entries(membershipLabels))calendarFilters['membership-'+key]=label+' 표본 변경';
  for(const [state,label] of Object.entries(sessionStatus)){
   if(state!=='aligned')calendarFilters['held-'+state]=state==='pending'?'관측 기준일 미도래 · 목표일 미확정':label;
  }
  status.tabIndex=-1;
 // Keep the original record position across all six horizons, even for
 // same-date signals or records without an event ID.
 function eventSummary(line,index){
  const detail=add(line,'details');
  detail.dataset.eventHorizons='';
  add(detail,'summary','이 사건의 6개 기간 대조');
  detail.ontoggle=()=>{
   if(!detail.open||detail.childElementCount>1||!detail.isConnected)return;
   const checks=calendar.periods.map(p=>p.checks[index]);
   const aligned=checks.filter(c=>c.state==='aligned').length;
   const scheduled=checks.filter(c=>isScheduled(c,calendar.limit)).length;
   add(detail,'p','일치 '+aligned+'건 · 예정 '+scheduled+'건 · 확인 필요 '+(checks.length-aligned-scheduled)+'건');
   for(const [j,c] of checks.entries()){
    const p=board.periods[j],observation=p.records[index].observation;
    const block=add(detail,'section');
    block.dataset.horizon=p.sessions;
    add(block,'strong',researchObservationPeriod(p.sessions)+' · '+sessionStatus[c.state]);
    if(c.date)add(block,'p','확인할 날짜 '+c.date);
    if(c.target)add(block,'p','목록상 목표일 '+c.target);
    if(c.state==='aligned')add(block,'p','수익률 '+fmt(observation.returnPct)+'% · 최대 낙폭 '+fmt(observation.maxDrawdownPct)+'%');
   }
   add(detail,'p','입력 거래일과 일치한 기간만 수치를 표시합니다. 공식 거래일 검증 전입니다.');
  };
 }
  function render(){
   const p=board.periods[period.selectedIndex],key=filter.value;
   const action=calendar&&Object.hasOwn(calendarFilters,key)?key:null;
   const review=calendar?.periods[period.selectedIndex];
   const items=p.records.map((r,i)=>({record:r,index:i,check:review?.checks[i]})).filter(({record:x,check,index})=>action?matches(check,action,index):key==='all'||x.state===key||
    key==='latest'&&x.observation?.date===board.last||
    key==='afterScope'&&x.observation?.date>board.scopeEnd);
   status.textContent='표시 대상 '+items.length+'건 · 완료 중 마지막 입력일 '+p.counts.latest+'건 · 탐색 종료일 이후 '+p.counts.afterScope+'건';
   if(action)status.textContent=calendarFilters[action]+(sinceKeys.includes(action)?' · '+since.after+' 이후':action==='target'?' '+chosenDate:action==='blocker'?' '+blocker.date+' · '+sessionStatus[blocker.state]:'')+" · "+status.textContent;
   if(review)status.textContent+=' · 선택 기간 전체 거래일 일치 '+review.aligned+'건 · 관측 예정 '+review.scheduled+'건 · 확인 필요 '+review.held+'건';
   list.replaceChildren();
   let i=0;
   more.onclick=()=>{
    const end=Math.min(i+15,items.length);
    for(;i<end;i++){
     const {record:{event,ambiguous,state,remaining,observation:f},check}=items[i];
     const line=add(list,'article');
     if(ambiguous){
      add(line,'p','사건 ID '+event.id+' · 사건 정보 충돌로 상세 연결 및 대조 보류');
      continue;
     }
     const button=add(line,'button',event.date+' · '+typeLabel(event));
     button.type='button';button.style.minHeight='44px';
     button.onclick=()=>show(event);
     if(check)add(line,'p',sessionStatus[check.state]+(check.date?' · '+check.date:'')+(check.target?' · 목록상 목표일 '+check.target:''));
     if(check){
      const id=items[i].index;
      if(comparison)for(const [name,label] of Object.entries(membershipLabels)){
       const m=comparison.membership[name].changes.get(id);
       if(!m)continue;
       const reason=m.reason==='incomplete'?'6개 기간 일치 조건 미충족':
        (m.reason==='shared-close'?'기준 종가 공유':'수익률 구간 겹침')+' · 먼저 선택된 사건일 '+m.blockedByDate;
       add(line,'p',label+(m.joined?' 편입 · 이전 제외 사유 ':' 제외 · 현재 제외 사유 ')+reason).dataset.membershipChange=name;
      }
      const change=comparison?.periods[period.selectedIndex].changes.get(id);
      if(change){
       const c=change.old;
       if(change.firstDifference)add(line,'p','사건일부터 확인한 첫 목록 차이 · '+dateDifference(change.firstDifference));
       add(line,'p','이전 목록 · '+sessionStatus[c.state]+(c.date?' · 확인 날짜 '+c.date:'')+' · 목표일 '+(c.target??'미확정')+(change.shifted?' → '+check.target:'')).dataset.previousCalendar='';
      }
      eventSummary(line,id);
      if(samples.common.has(id)){
       const longest=board.periods.at(-1).records;
       const range=k=>longest[k].event.date+' ~ '+longest[k].observation.date;
       const detail=add(line,'details');
       detail.dataset.intervalSelection='';
       add(detail,'summary','60번째 관측까지의 표본 선택 근거');
       add(detail,'p','이 사건 '+range(id));
       for(const [rule,label] of [['disjointReturns','수익률'],['disjointPrices','종가']]){
        const e=samples.cohorts[rule].excluded.get(id);
        add(detail,'p',label+' 비중복 · '+(!e?'포함':'제외 · '+(e.reason==='shared-close'?'기준 종가 공유':'수익률 구간 겹침')+' · 선택 구간 '+range(e.blockedBy)));
       }
      }
      if(check.state!=='aligned'){
       add(line,'p',isScheduled(check,calendar.limit)?'목표일 도래 전 · 수치 미표시':'거래일 대조 보류 · 수치 미표시');
       continue;
      }
     }
     add(line,'p',f?(check?'입력 관측 기준 · ':'')+f.date+' · 수익률 '+fmt(f.returnPct)+'% · 최대 낙폭 '+fmt(f.maxDrawdownPct)+'%'+(f.date>board.scopeEnd?' · 탐색 종료 후':''):
      titles[state]+(remaining===null?'':' · 추가 관측 '+remaining+'개 필요'));
     if(check&&f){
      const path=add(line,'details');path.dataset.followupPath='';
      add(path,'summary','기준 종가와 낙폭·회복 경로');
      const record=items[i].record;
      path.ontoggle=()=>{
       if(!path.open||path.childElementCount>1||!path.isConnected)return;
       const a=followupPath(rows,record,check);
       if(!a){add(path,'p','관측 경로 대조 보류');return;}
       const point=x=>x.date+' 종가 '+fmt(x.close);
       add(path,'p','사건일 '+point(a.base)+' → 목표일 '+point(a.end));
       if(!a.peak){add(path,'p','구간 내 종가 하락 없음');return;}
       add(path,'p','최대 낙폭 구간 · 고점 '+point(a.peak)+' → 저점 '+point(a.trough));
       add(path,'p',a.recovery?'고점 회복 '+point(a.recovery)+' · 저점 이후 '+a.recoverySteps+'번째 관측':'목표일까지 해당 고점 미회복');
       add(path,'p','같은 최대 낙폭은 첫 구간을 표시합니다. 회복은 저점 이후 처음으로 해당 고점 이상이 된 종가 기준입니다.');
      };
     }
    }
    more.hidden=i>=items.length;
   };
   more.onclick();
  }
  period.onchange=filter.onchange=()=>render();
  render();
 };
}
