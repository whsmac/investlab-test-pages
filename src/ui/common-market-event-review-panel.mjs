import {showAuditRows} from './directional-audit-list.mjs';
import {compareScheduledDates} from '../analysis/shared-scheduled-event-review.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
// Local event review, intentionally separate from active notices and popup controller.
import {marketEventSnapshot,marketEventPage} from '../analysis/shared-market-event-review.mjs';
import {MAX_EVENT_FILE} from '../analysis/event-claim-context.mjs';
import {selectEventResearchCandidates} from '../analysis/shared-event-research-candidates.mjs';
import {readSharedDemoPacket,MAX_SHARED_DEMO_BYTES} from '../analysis/shared-knowledge-lookup.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
// Page-local only. The event page supplies the same dates as its export action.
// A new source invalidates any open review before it can be compared again.
const sourceChanges=new EventTarget();
let currentSource=null;
export function setCurrentMarketEvents(source){
 currentSource=source;
 sourceChanges.dispatchEvent(new Event('change'));
}
export function attachMarketEventReview(dialog){
 const root=el('details');root.id='caEventReview';root.append(el('summary','시장 이벤트 연구 후보 (실제 알림 아님)'),el('p','11번 이벤트 앵커 파일의 관측일 및 확인 기준일을 비교합니다. 예정 일정과의 날짜 일치는 실제 경보를 발행하지 않습니다.'));
 const consent=el('input');consent.type='checkbox';consent.id='ceConsent';const label=el('label',' 연구 자료 이용조건 확인');label.prepend(consent);
 const file=el('input');file.type='file';file.id='ceFiles';file.multiple=true;file.accept='.json,application/json';file.disabled=true;const fl=el('label','11번 이벤트 JSON (최대 6개)');fl.append(file);
 const days=el('select');days.id='ceDays';for(const n of [7,30,90])days.append(new Option(n+'일',String(n)));const dl=el('label','확인 기준일 기간');dl.append(days);
 const run=el('button','연구 후보 확인');run.type='button';run.id='ceRun';run.disabled=true;
 const clearBtn=el('button','자료 지우기');clearBtn.type='button';clearBtn.id='ceClear';
 const status=el('p','시장 이벤트 연구자료 미연결');status.id='ceStatus';status.setAttribute('role','status');const result=el('div');result.id='ceResults';root.append(label,fl,dl,run,clearBtn,status,result);
 const related=el('details');related.id='ceResearch';related.append(el('summary','관련 공동 연구자료 후보 찾기'),el('p','등록일과 지수·시장 분류·관련 표현을 비교합니다. 이벤트 원인·연구 중요도·실제 경보를 자동 판정하지 않습니다.'));
 const eventSelect=el('select');eventSelect.id='ceResearchEvent';const evLabel=el('label','대상 이벤트');evLabel.append(eventSelect);
 const researchFile=el('input');researchFile.type='file';researchFile.id='ceResearchFile';researchFile.accept='.json,application/json';const rfLabel=el('label','합성 공동 연구자료 JSON');rfLabel.append(researchFile);
 const count=el('select');count.id='ceResearchLimit';for(const n of [3,5,10,20])count.append(new Option(n+'건',String(n)));count.value='5';const cl=el('label','표시 사례수');cl.append(count);
 const find=el('button','관련 연구자료 선정');find.type='button';find.id='ceResearchRun';const rs=el('p','연구자료 미연결');rs.id='ceResearchStatus';rs.setAttribute('role','status');const rr=el('div');rr.id='ceResearchResults';related.append(evLabel,rfLabel,cl,find,rs,rr);root.append(related);
 let eventPackets=null,reviewAt=null,researchEpoch=0;
 function clearResearch(reset=false){researchEpoch++;rr.replaceChildren();rs.textContent='연구자료 미연결';if(reset){eventPackets=null;reviewAt=null;eventSelect.replaceChildren();researchFile.value='';}const enabled=!!eventPackets&&consent.checked&&eventSelect.options.length>0;eventSelect.disabled=researchFile.disabled=count.disabled=!enabled;find.disabled=!enabled||!researchFile.files.length;}
 eventSelect.onchange=researchFile.onchange=count.onchange=()=>clearResearch();
 find.onclick=async()=>{clearResearch();const g=researchEpoch;try{const f=researchFile.files[0];if(!eventPackets||!reviewAt||!consent.checked||!f||f.size>MAX_SHARED_DEMO_BYTES)throw Error('공동 연구자료 및 이용조건 확인');find.disabled=true;const raw=JSON.parse(await f.text());if(g!==researchEpoch||!dialog.open||!consent.checked)return;const r=selectEventResearchCandidates(eventPackets,raw,{asOf:reviewAt,consent:true,eventKey:eventSelect.value,eventOffset:pageOffset,days:Number(days.value),limit:Number(count.value)});const records=readSharedDemoPacket(raw,{consent:true}),by=new Map(records.map(x=>[x.id,x]));rs.textContent='관련 연구 후보 '+r.total+'건 · 표시 '+r.candidates.length+'건 · '+r.lower+' ~ '+r.upper;
 const timing={'before-observation':'관측일 이전 등록','same-or-between-dates':'관측·확인일 사이 등록','after-confirmation':'확인일 이후 등록'};
 for(const x of r.candidates){const a=el('details');a.append(el('summary',x.title),el('p',timing[x.timing]+' · '+x.registeredDate+' · '+x.reasons.join(' / ')),el('p',by.get(x.entryId).body),el('p','원본 ID '+x.rootIds.join(', ')));rr.append(a);}
 rr.append(el('p','원본 계보 그룹 '+r.rootGroups.length+'개 (독립 증거 아님) · 원인·지지/반대 분류 미확인 · 실제 알림 없음'));
 }catch(e){if(g===researchEpoch)rs.textContent='검토 보류: '+e.message;}finally{if(g===researchEpoch)find.disabled=!eventPackets||!consent.checked||!researchFile.files.length;}};
 clearResearch(true);
 const compare=el('button','예정 일정과 날짜 대조');
 compare.type='button';compare.id='ceCompareDates';compare.disabled=true;
 const dates=el('div');dates.id='ceDateResults';dates.setAttribute('aria-live','polite');
 root.append(el('p','예정 시장 이벤트에서 일정 확인 후 대조할 수 있습니다. 조회 기간의 전체 시장 후보와 대조합니다. 일정과 시장 후보를 모두 조회한 시점 중 이른 시각까지 기록된 버전만 사용합니다.'),compare,dates);
 let market=null,schedule=null,pageOffset=0;
 function clearDates(){
  dates.replaceChildren();
  compare.disabled=!market||!schedule||!consent.checked;
 }
 compare.onclick=()=>{
  clearDates();
  if(compare.disabled||!dialog.open)return;
  const r=compareScheduledDates(schedule.packet,market,{consent:true,scheduleAsOf:schedule.asOf});
  dates.append(el('p','뉴욕 날짜 일치 '+r.matches.length+'쌍 · 시각 미상 '+r.unknown+'건 · 예정 시각 이후 또는 동시 기록 '+r.late+'건 제외'),
   el('p','최신 집계에서 취소와 미도래 일정은 제외합니다. 날짜만 대조하며 실제 발표·원인·선후 관계는 미확인입니다. 실제 알림 없음.'));
  const d=r.disposition;
  const audit=el('details');audit.id='ceDateAudit';
  audit.append(el('summary','일정별 대조 결과 · 전체 '+d.total+'건 중 일치 '+d.matched+'건'),
   el('p','일정 기록 마감 '+r.recordedThrough+' · 예정 시각 경과 판단 기준 '+market.asOf),
   el('p','취소 '+d.cancelled+'건 · 시각 미상 '+d.unknown+'건 · 예정 시각 미경과 '+d.notDue+'건 · 동시·사후 기록 '+d.late+'건 · 전체 후보와 날짜 불일치 '+d.unmatched+'건'),
   el('p','마감 시각에 확인된 최신 버전만 일정별로 한 번 셉니다. 이전 버전 대조는 별도입니다.'));
  dates.append(audit);
  if(r.audit.length)showScheduleAudit(audit,r.audit);
  showEventScheduleAudit(dates,r.events);
  const stats=r.counts;
  dates.append(el('p','일치 일정 '+stats.schedules+'건 · 시장 후보 '+stats.events+'건 · 같은 일정이 여러 후보와 연결될 수 있습니다.'),
   el('p','관측일만 '+stats.observed+'쌍 · 확인일만 '+stats.confirmed+'쌍 · 양쪽 일치 '+stats.both+'쌍'));
  const prior=el('details');
  if(r.priorMatches.length){
   prior.id='cePriorDates';
   prior.append(el('summary','예정 직전 기록 대조 · 이전 버전 '+r.priorVersions+'건 · '+r.priorMatches.length+'쌍'),
    el('p','예정 시각 직전까지 유효했고 그 시각 또는 이후에 변경된 일정입니다. 최신 집계에서 제외합니다. 한 일정이 여러 번 연기되면 각 예정 시각별로 표시합니다. 실제 발표 여부는 미확인입니다.'));
   dates.append(prior);
   showPairs(prior,r.priorMatches);
  }
  if(r.matches.length)showPairs(dates,r.matches);
  function showPairs(root,pairs){
   const pageSize=30;
   const controls=el('div'),ticker=el('select'),part=el('select');
   ticker.setAttribute('aria-label','대조 지수');
   part.setAttribute('aria-label','날짜 일치 구분');
   ticker.add(new Option('모든 지수','all'));
   for(const t of new Set(pairs.map(x=>x.ticker)))ticker.add(new Option(researchIndexLabel(t),t));
   for(const [value,label] of [['all','전체 일치'],['observed','관측일만'],['confirmed','확인일만'],['both','양쪽 일치']])part.add(new Option(label,value));
   controls.append(ticker,part);
   const nav=el('div'),previous=el('button','이전 30쌍'),next=el('button','다음 30쌍');
   previous.type=next.type='button';
   const range=el('p'),list=el('div');
   range.tabIndex=-1;range.setAttribute('role','status');
   nav.append(previous,next);
   root.append(controls,nav,range,list);
   const reasons={cancelled:'취소',rescheduled:'일정 변경',unknown:'시각 미확정으로 변경',metadata:'기록 갱신'};
   const type=x=>x.observed&&x.confirmed?'both':x.observed?'observed':'confirmed';
   let offset=0,filtered=pairs;
   function renderPage(start){
    if(!dates.contains(list)||!dialog.open||!consent.checked||start<0||(start&&start>=filtered.length))return;
    offset=start;
    nav.hidden=filtered.length<=pageSize;
    previous.disabled=start===0;
    next.disabled=start+pageSize>=filtered.length;
    range.textContent=filtered.length?'시간순 '+(start+1)+'~'+Math.min(start+pageSize,filtered.length)+'쌍 / 전체 '+filtered.length+'쌍':'선택 조건에 일치하는 쌍이 없습니다.';
    list.replaceChildren();
    for(const x of filtered.slice(start,start+pageSize)){
     const label=x.observed&&x.confirmed?'관측일·확인일':x.observed?'관측일':'확인일';
     const a=el('article');
     a.append(el('h4',x.date+' '+label+' · '+researchIndexLabel(x.ticker)+' '+x.eventTitle),
      el('p',x.title+' · '+x.id+' v'+x.version+' · 예정 '+x.scheduledAt),
      el('p','한국 예정일 '+x.scheduledDate+' · 일정 기록 '+x.recordedAt),el('p',x.sourceUrl));
     if(x.change)a.append(el('p','v'+x.nextVersion+' '+reasons[x.change]+' · 기록 '+x.changedAt+
      (x.change==='rescheduled'?' · 변경 예정 시각 '+x.nextScheduledAt:'')+
      ' · 조회 기준 최신 v'+x.latestVersion+(x.latestStatus==='cancelled'?' 취소':' 일정 등록')));
     list.append(a);
    }
   }
   ticker.onchange=part.onchange=()=>{
    filtered=pairs.filter(x=>(ticker.value==='all'||ticker.value===x.ticker)&&(part.value==='all'||part.value===type(x)));
    renderPage(0);
   };
   previous.onclick=()=>{renderPage(offset-pageSize);range.focus();};
   next.onclick=()=>{renderPage(offset+pageSize);range.focus();};
   renderPage(0);
  }

 };
 dialog.append(root);
 let epoch=0;function clear(){epoch++;market=null;clearDates();clearResearch(true);result.replaceChildren();status.textContent='시장 이벤트 연구자료 미연결';run.disabled=!consent.checked||!file.files.length;}
 function reset(){file.value='';file.disabled=!consent.checked;clear();}
 const useCurrent=el('button');
 useCurrent.type='button';useCurrent.id='ceCurrent';useCurrent.style.minHeight='44px';
 fl.before(useCurrent);
 function syncSource(){
  useCurrent.hidden=!currentSource;
  useCurrent.disabled=!currentSource||!consent.checked;
  useCurrent.textContent=currentSource?'현재 11번 자료로 검토 · '+currentSource.label:'';
 }
 let fromPage=false;
 function changed(){
  if(fromPage){clear();status.textContent='11번 자료가 변경되어 다시 검토해 주세요.';fromPage=false;}
  syncSource();
 }
 sourceChanges.addEventListener('change',changed);
 syncSource();
 consent.onchange=()=>{fromPage=false;reset();syncSource();};
 file.onchange=()=>{fromPage=false;clear();};
 days.onchange=()=>{if(fromPage)review(true);else clear();};
 clearBtn.onclick=()=>{consent.checked=false;consent.onchange();};
 dialog.addEventListener('close',()=>{
  sourceChanges.removeEventListener('change',changed);
  epoch++;market=null;clearDates();clearResearch(true);result.replaceChildren();file.value='';
 },{once:true});
 useCurrent.onclick=()=>review(true);
 run.onclick=()=>review(false);
 async function review(usePage){
  if(!consent.checked||!dialog.open)return;
  fromPage=usePage;
  if(usePage)file.value='';
  clear();
  const g=epoch;
  try{
   run.disabled=true;
   let packets;
   if(usePage){
    if(!currentSource)throw Error('11번 공개 연구자료 미연결');
    packets=[currentSource.read()];
   }else{
    const files=[...file.files];
    if(!files.length||files.length>6||files.some(f=>f.size>MAX_EVENT_FILE)||files.reduce((n,f)=>n+f.size,0)>6000000)throw Error('파일 개수·용량 및 이용조건 확인');
    packets=await Promise.all(files.map(async f=>JSON.parse(await f.text())));
   }
   if(g!==epoch||!dialog.open||!consent.checked)return;
   const now=new Date().toISOString();
 const opts={asOf:now,days:Number(days.value),consent:true,limit:30};
 market=marketEventSnapshot(packets,opts);
 const firstPage=marketEventPage(market,opts);
 eventPackets=packets;reviewAt=now;
 status.textContent=(usePage?'현재 11번 자료 · '+currentSource.label+' · ':'')+firstPage.start+' ~ '+firstPage.end+' · 연구 후보 '+firstPage.total+'건 · 실제 알림 없음';
 if(usePage&&packets[0].last_observation<firstPage.start)result.append(el('p','조회 기간 이전에 자료가 끝났습니다. 마지막 관측일 '+packets[0].last_observation+' · 최근 사건 발생 여부는 확인할 수 없습니다.'));
 for(const c of firstPage.coverage)result.append(el('p',researchIndexLabel(c.ticker)+' · '+c.mode+' · 자료 범위 '+c.from+' ~ '+c.to));
 const pageInfo=el('p'),list=el('div');
 pageInfo.id='cePageInfo';pageInfo.tabIndex=-1;
 const previous=el('button','이전 후보 30건'),next=el('button','다음 후보 30건');
 previous.type=next.type='button';
 if(firstPage.total>opts.limit)result.append(el('p','일정은 전체 후보와 대조합니다. 공동 연구자료는 현재 페이지의 후보에서 선택합니다.'),previous,next,pageInfo);
 result.append(list);
 function display(r){
  pageOffset=r.offset;clearDates();eventSelect.replaceChildren();list.replaceChildren();
  previous.disabled=!r.offset;next.disabled=r.offset+r.rows.length>=r.total;
  pageInfo.textContent=r.rows.length?(r.offset+1)+'~'+(r.offset+r.rows.length)+' / '+r.total+'건 · 미표시 '+r.omittedCount+'건':'후보 없음';
  for(const row of r.rows){
   eventSelect.append(new Option(researchIndexLabel(row.ticker)+' · '+row.title+' · '+row.observationDate,row.key));
   const a=el('article');
   a.append(el('h4',researchIndexLabel(row.ticker)+' · '+row.title),el('p','관측 '+row.observationDate+' · 확인 '+row.confirmationDate+' · 자료 기준 '+row.dataAsOf),el('p','출처 '+row.source+' · 최초 가용시점 미검증'));
   list.append(a);
  }
  clearResearch();
 }
 function move(step){
  if(g!==epoch||!dialog.open||!consent.checked)return;
  display(marketEventPage(market,{...opts,offset:pageOffset+step}));
  pageInfo.focus();
 }
 previous.onclick=()=>move(-opts.limit);next.onclick=()=>move(opts.limit);
 display(firstPage);
 result.append(el('p','자료 없음은 이벤트 없음 또는 안전을 뜻하지 않음 · 실제 팝업·이메일·모델 반영 없음'));const link=el('a','11번 시장 주요 이벤트 연구 열기');link.href='market-inflection-research.html';link.target='_blank';link.rel='noopener noreferrer';result.append(link);
 }catch(e){if(g===epoch)status.textContent='검토 보류: '+e.message;}finally{if(g===epoch)run.disabled=!consent.checked||!file.files.length;}};
 return packet=>{schedule=packet;clearDates();};
}

function showScheduleAudit(root,records){
 const reasons={matched:'날짜 일치',cancelled:'취소',unknown:'예정 시각 미상',notDue:'예정 시각 미경과',late:'동시·사후 기록',unmatched:'전체 후보와 날짜 불일치'};
 const reason=el('select'),label=el('label','일정 대조 사유 ');
 reason.id='ceScheduleReason';
 reason.append(new Option('전체',''));
 for(const [key,name] of Object.entries(reasons)){
  const count=records.filter(r=>r.state===key).length;
  if(count)reason.append(new Option(name+' '+count+'건',key));
 }
 label.append(reason);
 const output=el('div');
 root.append(label,output);
 function draw(){
  const rows=records.filter(x=>!reason.value||x.state===reason.value);
  output.replaceChildren();
  showAuditRows(output,rows,'일정별 근거',(parent,x)=>{
   const item=el('details');item.dataset.scheduleId=x.id;item.style.overflowWrap='anywhere';
   item.append(el('summary',x.scheduledDate+' · '+x.title+' · v'+x.version+' · '+reasons[x.state]),
    el('p','일정 ID '+x.id+' · 기록 '+x.recordedAt),
    el('p','한국 예정일 '+x.scheduledDate+' · 뉴욕 날짜 '+(x.nyDate??'시각 미상으로 환산 보류')),
    el('p','예정 시각 '+(x.scheduledAt??'미확인')+' · 출처 '+x.sourceUrl));
   if(x.pairs)item.append(el('p','전체 시장 후보와 일치 '+x.pairs+'쌍'));
   appendScheduleLineage(item,x.versions);
   parent.append(item);
  },{field:'한국 예정일',value:x=>x.scheduledDate});
 }
 reason.onchange=draw;draw();
}

function showEventScheduleAudit(parent,events){
 if(!events.length)return;
 const root=el('details');root.id='ceEventDates';root.style.overflowWrap='anywhere';
 const states={current:'최신만 일치',prior:'이전만 일치',both:'최신·이전 모두 일치',none:'일치 없음'};
 const label=el('label','시장 후보별 일정 일치 구분 '),filter=el('select');
 filter.append(new Option('전체 후보',''));
 for(const [key,name] of Object.entries(states)){
  const n=events.filter(x=>x.state===key).length;
  if(n)filter.append(new Option(name+' '+n+'건',key));
 }
 label.append(filter);
 const output=el('div');
 root.append(el('summary','시장 후보별 일정 대조 · 전체 '+events.length+'건'),
  el('p','예정 직전의 이전 버전과 최신 버전을 분리합니다. 같은 일정의 이전 버전이 여럿이어도 일정 ID는 한 번만 셉니다. 날짜 일치로 실제 발표나 영향을 판단할 수 없습니다.'),label,output);
 parent.append(root);
 function draw(){
  output.replaceChildren();
  const selected=events.filter(e=>!filter.value||filter.value===e.state);
  showAuditRows(output,selected,'시장 후보',(target,e)=>{
   const item=el('details');item.dataset.marketState=e.state;
   item.append(el('summary',researchIndexLabel(e.ticker)+' · '+e.title+' · 관측 '+e.observationDate+' · 확인 '+e.confirmationDate+' · '+states[e.state]));
   item.ontoggle=()=>{
    if(!item.open||item.childElementCount>1)return;
    item.append(el('p','일정 ID '+e.schedules.length+'개 · 최신 '+e.current+'개 · 이전 '+e.prior+'개 · 양쪽 공통 '+e.shared+'개'));
    const line=(label,x)=>label+' v'+x.version+' · '+x.title+' · 뉴욕 '+x.date+' · '+(x.observed&&x.confirmed?'관측일·확인일':x.observed?'관측일':'확인일');
    showAuditRows(item,e.schedules,'일치 일정',(panel,s)=>{
     panel.append(el('h4',s.id));
     if(s.current)panel.append(el('p',line('최신',s.current)));
     for(const x of s.prior)panel.append(el('p',line('이전',x)));
    },{field:'일정 ID',value:s=>s.id,search:true});
   };
   target.append(item);
  },{field:'확인일',value:e=>e.confirmationDate});
 }
 filter.onchange=draw;draw();
}

export function appendScheduleLineage(item,versions){
 if(versions.length<2)return;
 const changes={cancelled:'취소',restored:'재등록',date:'한국 예정일',instant:'예정 시각',title:'제목',source:'출처'};
 const timings={before:'이전 예정 시각 전',equal:'이전 예정 시각과 동시',after:'이전 예정 시각 후',unknown:'이전 예정 시각 미상'};
 const history=el('details');
 history.dataset.scheduleVersions='';
 history.append(el('summary','기록 마감까지의 버전 '+versions.length+'건'));
 item.append(history);
 history.ontoggle=()=>{
  if(!history.open||history.childElementCount>1)return;
  showAuditRows(history,[...versions].reverse(),'일정 버전',(page,x)=>{
   const panel=el('div');
   panel.append(el('h4','v'+x.version+' · '+x.title+' · '+(x.status==='cancelled'?'취소':'예정')),
    el('p','한국 예정일 '+x.scheduledDate+' · 예정 시각 '+(x.scheduledAt??'미확인')),
    el('p','기록 '+x.recordedAt+' · 출처 '+x.sourceUrl));
   if(x.version>1){
    panel.append(el('p','직전 대비 '+(x.changed.map(k=>changes[k]).join(' · ')||'표시 항목 동일')));
    if(x.timing)panel.append(el('p','변경 기록 시점 · '+timings[x.timing]));
    if(x.shiftMs){
     const minutes=Math.abs(x.shiftMs)/60000;
     panel.append(el('p','예정 시각 '+(minutes<1?'1분 미만':Number.isInteger(minutes)?minutes+'분':Math.floor(minutes)+'분 초과')+(x.shiftMs<0?' 앞당김':' 연기')));
    }
   }
   page.append(panel);
  },{field:'한국 예정일',value:x=>x.scheduledDate});
 };
}
