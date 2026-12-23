import {meetingEvidence} from '../analysis/shared-report-discussion-summary.mjs';
import {readReportMarketContext} from '../analysis/shared-report-market-context.mjs';
import {researchIndexLabel,referenceCaption} from './phase2-research-display.mjs';
import {meetingTaskStatus as names,createMeetingFollowup,MAX_MEETING_ARCHIVE_BYTES} from '../analysis/shared-meeting-followup.mjs';
import {REPORT_CONTRIBUTION_LABELS,latestReportReferences} from '../analysis/shared-report-demo.mjs';
const $=id=>document.getElementById(id);
const scenarioLabel=s=>researchIndexLabel(s.ticker)+' · '+s.id+' · '+s.baseDate+' · '+s.months+'개월 · 보고서 v'+s.reportVersion;

export function attachMeetingFollowup({getArchive,getRecords,openOriginal,openReport,composeDraft,printContent,clearMeetingPrint}){
 const journal=createMeetingFollowup(),status=$('smStatus'),now=()=>new Date().toISOString();
 let archiveEpoch=0,archiveBusy=false,scenarioMeeting=null;
 const briefingRoot=$('smBriefingRows'),briefingStatus=$('smBriefingStatus');
 $('smBriefingEnd').value=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 function refreshBriefing(){
  briefingRoot.replaceChildren();
  if(!$('srConsent').checked){briefingStatus.textContent='합성 공동 회의 브리핑 미연결 · 개인 브리핑과 별도';return;}
  try{
   const data=journal.briefing({kind:$('smBriefingKind').value,end:$('smBriefingEnd').value,asOf:now(),consent:true});
   briefingStatus.textContent=data.start+' ~ '+data.end+' (한국시간) · 합성 회의 '+data.meetings.length+'건 · 기간 내 연구 활동 '+data.meetings.reduce((n,m)=>n+m.tasks.length,0)+'건 · 미검증';
   for(const m of data.meetings){
    const row=text(briefingRoot,'article','');row.className='claim';
    text(row,'h4',(m.meetingInPeriod?'회의결과':'이전 회의의 후속 활동')+' · '+m.reportPeriod+' · 보고서 v'+m.reportVersion);
    text(row,'p',m.summary);text(row,'p','회의 기록 '+m.recordedAt+' · 보고서 '+m.reportId+' · 기준 '+m.reportAsOf);
    for(const t of m.tasks){
     text(row,'p',t.title+' · v'+t.version+' · '+names[t.status]+' · '+t.lastRecordedAt);
     text(row,'p',t.note);if(t.scenarioRef)text(row,'p','연결 보존 전망: '+scenarioLabel(t.scenarioRef)+' · 합성 참고');
     if(t.evidenceId){const link=text(row,'button','연결 연구자료 열기');link.type='button';link.onclick=()=>openOriginal(t.evidenceId);}
    }
    const button=text(row,'button','회의·후속 과제 이력 열기');button.type='button';button.onclick=()=>{if(!$('srConsent').checked)return;$('srMeeting').open=true;$('smMeeting').value=m.id;refresh();$('srMeeting').scrollIntoView({block:'start'});};
   }
   if(!data.meetings.length)text(briefingRoot,'p','선택 기간의 합성 회의·연구 활동 없음 (실제 자료 0건 의미 아님)');
  }catch(e){briefingStatus.textContent=e.message;}
 }
 $('smBriefingKind').onchange=$('smBriefingEnd').onchange=refreshBriefing;
 const text=(parent,tag,value)=>{const e=document.createElement(tag);e.textContent=value;parent.append(e);return e;};
 function options(id,rows){const s=$(id),old=s.value;s.replaceChildren(...rows.map(([v,l])=>new Option(l,v)));if(rows.some(([v])=>v===old))s.value=old;}
 const reportKey=r=>JSON.stringify([r.id,r.version]);
 const meetingSelectors=['smReport','smMeeting','smSource','smContribution','smEvent','smScenario','smSelect','smEvidence'];
 const meetingInputs=[...meetingSelectors,'smSummary','smTitle','smPlan','smState','smNote','smArchiveFile'];
 const meetingActions=['smRecord','smTask','smDraft','smProgress','smArchiveExport','smArchiveImport'];
 const agenda=document.createElement('section');
 agenda.id='smAgendaReview';
 agenda.style.overflowWrap='anywhere';
 $('smReport').closest('label').after(agenda);
 function showAgenda(){
  clearMeetingPrint();
  agenda.replaceChildren();
  if(!$('srConsent').checked)return;
  const key=$('smReport').value;
  const report=getArchive().find(r=>reportKey(r)===key&&r.kind!=='daily');
  if(!report)return;
  const review=meetingEvidence(report);
  text(agenda,'h4','핵심 토의 안건 · '+report.end+' · v'+report.version);
  text(agenda,'p',review.manualAgenda||'안건 미입력 · 확인할 쟁점을 먼저 정해 주세요.');
  text(agenda,'p','현재 실제 전망 미연결 · 보고서 당시 합성 참고만 표시합니다.');
  if(report.overview){
   const s=report.overview.snapshot;
   text(agenda,'p',researchIndexLabel(s.ticker)+' · '+s.asOf+' 기준 경로는 보고서에서 확인');
  }
  for(const ref of latestReportReferences(report)){
   text(agenda,'p',referenceCaption(ref)+' · '+(ref.conflict?'같은 기준일 자료 충돌 · 수치 비교 보류':'과거 중앙값 '+ref.historicalMedianPct+'% · '+ref.matchCount+'건'));
  }
  if(report.marketContext?.longScenarios?.length){
   const {start,end,asOf}=report;
   const market=readReportMarketContext(report.marketContext,{start,end,asOf,consent:true});
   for(const {context:c} of market.longScenarios){
    const v=c.indexAssumptions;
    text(agenda,'p',researchIndexLabel(c.ticker)+' · '+c.id+' · '+c.baseDate+' 기준 '+c.months+'개월 가정 · 낙관 '+v.optimistic+'% / 기준 '+v.base+'% / 비관 '+v.pessimistic+'%');
   }
  }
  function link(parent,label,id=null){
   const button=text(parent,'button',label);
   button.type='button';
   button.onclick=()=>{
    if(!$('srConsent').checked||$('smReport').value!==key||!getArchive().includes(report))return;
    openReport(report,id);
   };
  }
  link(agenda,'안건 보고서 보기');
  const labels={support:'지지',counter:'반대',uncertain:'중립·미확인'};
  text(agenda,'p','수동 분류 · 선택 순서 유지 · 건수는 근거의 강도나 독립성을 뜻하지 않습니다.');
  if(review.missing.length)text(agenda,'p',review.missing.map(k=>labels[k]).join('·')+' 자료 미선택 · 반론 부재나 합의로 해석하지 마세요.');
  if(review.sharedRoots.length)text(agenda,'p','찬반이 공유하는 최초 원본 '+review.sharedRoots.length+'건 · 같은 자료에 대한 해석 차이를 확인하세요.');
  const grid=text(agenda,'div','');
  grid.className='sr-stance-compare';
  for(const g of review.groups){
   const col=text(grid,'section','');
   col.dataset.meetingStance=g.stance;
   text(col,'h4',labels[g.stance]+' · '+g.rows.length+'건');
   if(!g.rows.length)text(col,'p','선택 자료 없음');
   for(const row of g.rows){
    const kind={feedback:'사용자 의견',ai_answer:'AI 답변 (수동 등록)',research:'연구'}[row.kind]||'자료';
    text(col,'strong',kind+' · '+row.title);
    text(col,'p',row.body);
    link(col,'원본·의견 보기',row.id);
   }
  }
  if(!report.includeDiscussion)text(agenda,'p','추가 의견 보존을 선택하지 않은 보고서입니다.');
  else for(const x of review.unclassified)text(agenda,'p','미분류 '+(x.kind==='feedback'?'의견':'AI 답변')+' · '+x.title+' · 찬반 추정 안 함');
  const {meetings,tasks}=journal.list();
  const related=meetings.filter(m=>m.reportId===report.id&&m.reportVersion===report.version);
  if(!related.length)text(agenda,'p','회의결과 미기록 · 부족한 근거와 추가 연구할 내용을 아래에 남겨 주세요.');
  for(const m of related){
   try{journal.reviewReport(m.id,{reports:[report],consent:true});}catch{continue;}
   text(agenda,'h4','회의결과 · '+m.recordedAt);
   text(agenda,'p',m.summary);
   const followup=tasks.filter(t=>t.meetingId===m.id);
   if(!followup.length)text(agenda,'p','추가 연구 미등록');
   for(const t of followup)text(agenda,'p','추가 연구 · '+t.title+' · '+names[t.history.at(-1).status]);
   const preview=text(agenda,'button','공유용 회의 요약 미리보기');
   preview.type='button';
   const area=text(agenda,'section','');
   const valid=()=>area.isConnected&&$('srConsent').checked&&$('smReport').value===key;
   preview.onclick=()=>{
    if(!valid())return;
    clearMeetingPrint();
    area.replaceChildren();
    const label=text(area,'label','회의결과와 후속 연구 제목·상태 포함');
    const include=document.createElement('input');
    include.type='checkbox';
    label.prepend(include);
    text(area,'p','안건 등 직접 입력한 내용에 개인정보가 없는지 확인하세요. 복사하거나 저장한 파일은 직접 관리해 주세요.');
    const output=text(area,'textarea','');
    output.readOnly=true;
    output.rows=10;
    output.style.width='100%';
    output.style.boxSizing='border-box';
    output.setAttribute('aria-label','공유용 요약 내용');
    const feedback=text(area,'p','');
    feedback.setAttribute('role','status');
    const getText=()=>{
     if(!valid()||!output.isConnected)throw Error('회의를 다시 선택하세요.');
     return journal.meetingText(m.id,{reports:getArchive(),consent:true,includeResults:include.checked});
    };
    function update(){
     clearMeetingPrint();
     feedback.textContent='';
     output.value='';
     try{output.value=getText();}catch(e){feedback.textContent=e.message;}
    }
    include.onchange=update;
    update();
    function action(caption,run){
     const button=text(area,'button',caption);
     button.type='button';
     button.onclick=async()=>{
      try{
       const value=getText();
       if(value!==output.value){update();feedback.textContent='변경된 요약을 확인한 후 다시 선택하세요.';return;}
       await run(value);
      }catch(e){feedback.textContent=e.message;}
     };
    }
    action('요약 복사',async value=>{
     try{await navigator.clipboard.writeText(value);}
     catch{
      if(valid()&&output.isConnected&&value===output.value){
       output.focus();output.select();feedback.textContent='선택한 요약을 직접 복사하세요.';
      }
      return;
     }
     if(valid()&&output.isConnected&&value===output.value)feedback.textContent='요약 복사 완료';
    });
    action('요약 인쇄·PDF',value=>{
     const content=document.createElement('section');
     text(content,'p',value);
     printContent(content,feedback,true);
    });
    action('요약 파일 저장',value=>{
     const url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));
     const a=document.createElement('a');
     a.href=url;a.download='INVESTLAB-meeting-'+report.end+'-v'+report.version+'.txt';
     document.body.append(a);
     try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    });
    action('요약 닫기',()=>{clearMeetingPrint();area.replaceChildren();preview.focus();});
    output.focus();
   };

  }
 }
 $('smReport').onchange=showAgenda;
 function refresh(){
  const allowed=$('srConsent').checked;
  for(const id of meetingInputs)$(id).disabled=!allowed;
  if(!allowed){
   clearMeetingPrint();
   agenda.replaceChildren();
   scenarioMeeting=null;
   for(const id of meetingSelectors)$(id).replaceChildren();
   for(const id of meetingActions)$(id).disabled=true;
   $('smHistory').replaceChildren();$('smContributionInfo').textContent='';$('smEventInfo').textContent='';$('smScenarioInfo').textContent='';
   status.textContent='합성 자료 이용 확인 필요 · 기존 회의이력은 현재 탭에 보존';
   refreshBriefing();return;
  }
  if(status.textContent.startsWith('합성 자료 이용 확인 필요 ·'))status.textContent='합성 회의이력 열람 가능 · 미검증';
  const {meetings,tasks}=journal.list(),reports=getArchive().filter(r=>r.kind!=='daily'),records=getRecords(),by=new Map(records.map(r=>[r.id,r]));
  options('smReport',reports.map(r=>[reportKey(r),r.label+' · '+r.end+' · v'+r.version]));
  showAgenda();
  options('smMeeting',meetings.map(m=>[m.id,m.period+' · v'+m.reportVersion+' · '+m.summary.slice(0,60)]));
  const m=meetings.find(x=>x.id===$('smMeeting').value);
  options('smSource',[['','연결 원본 없음'],...(m?.sourceIds??[]).map(id=>[id,by.get(id)?.title||id])]);
  options('smContribution',[['','가설 검토 연결 없음'],...(m?.contributionRefs??[]).filter(x=>!tasks.some(t=>t.meetingId===m.id&&t.contributionRef?.entryId===x.entryId)).map(x=>[x.entryId,x.title+' · v'+x.reviewVersion+' · '+REPORT_CONTRIBUTION_LABELS[x.status]])]);
  const eventRows=m?journal.eventOptions(m.id,{consent:true}):[];
  options('smEvent',[['','시장 이벤트 연결 없음'],...eventRows.filter(e=>!tasks.some(t=>t.meetingId===m.id&&t.eventRef?.key===e.key)).map(e=>[e.key,researchIndexLabel(e.ticker)+' · '+e.kind+' · 관측 '+e.date+' · 확인 '+e.confirmationDate])]);
  const selectedEvent=eventRows.find(e=>e.key===$('smEvent').value);
  $('smEventInfo').textContent=selectedEvent?'보고서 v'+selectedEvent.reportVersion+' · '+selectedEvent.key+' · 합성 참고 · 인과 및 독립 검증 전':'저장된 회의 보고서에 포함된 이벤트만 연결 가능';
  if(scenarioMeeting!==(m?.id??null)){$('smScenario').value='';scenarioMeeting=m?.id??null;}
  const scenarioRows=m?journal.scenarioOptions(m.id,{consent:true}):[];
  options('smScenario',[['','중장기 전망 연결 없음'],...scenarioRows.filter(s=>!tasks.some(t=>t.meetingId===m.id&&t.scenarioRef?.key===s.key)).map(s=>[s.key,scenarioLabel(s)])]);
  const selectedScenario=scenarioRows.find(s=>s.key===$('smScenario').value);$('smScenarioInfo').textContent=selectedScenario?'선택 보존 전망: '+scenarioLabel(selectedScenario)+' · 합성 참고 · 실제 발행 미검증':'저장된 회의 보고서에 포함된 보존 전망만 연결 가능';
  const ref=m?.contributionRefs?.find(x=>x.entryId===$('smContribution').value);
  $('smContributionInfo').textContent=ref?'회의 기준 검토 v'+ref.reviewVersion+' · '+ref.reviewAsOf+' · '+researchIndexLabel(ref.ticker)+' · '+ref.horizonDays+'일 · 동일 표본 '+ref.n+'/'+ref.plannedCount+'건 · 미검증':'선택한 보고서의 가설 검토만 연결 가능';
  options('smSelect',tasks.map(t=>[t.id,t.title+' · '+names[t.history.at(-1).status]]));
  options('smEvidence',[['','연결 자료 없음'],...records.filter(r=>r.body.split(/\r?\n/).includes('연구과제 ID: '+$('smSelect').value)).map(r=>[r.id,r.title||r.id])]);
  const root=$('smHistory');root.replaceChildren();
  for(const m of meetings){const a=text(root,'article','');a.className='claim';text(a,'h4','회의결과 · '+m.period+' · 보고서 v'+m.reportVersion);text(a,'p',m.summary);text(a,'p','기록 '+m.recordedAt);let savedReport=null;try{savedReport=journal.reviewReport(m.id,{reports,consent:true});}catch{}
   const recall=(selectedId=null)=>{if(!$('srConsent').checked)return;try{openReport(journal.reviewReport(m.id,{reports:getArchive(),selectedId,consent:true}),selectedId);}catch(e){status.textContent=e.message;}};
   const open=text(a,'button','당시 회의 보고서 열기');open.type='button';open.disabled=!savedReport;open.onclick=()=>recall();
   if(!savedReport)text(a,'p','회의 당시 보고서 원본·버전 불일치 또는 미확보');
   else if(savedReport.selectedIds.length){
    const pick=text(a,'select','');pick.setAttribute('aria-label','회의 당시 선택 원본');pick.dataset.meetingSourceRecall='true';
    const frozen=new Map(savedReport.records.map(x=>[x.id,x]));
    for(const id of savedReport.selectedIds){const row=frozen.get(id);pick.append(new Option(row.title||row.body.slice(0,70),id));}
    const sourceOpen=text(a,'button','당시 원본·피드백 열기');sourceOpen.type='button';sourceOpen.onclick=()=>recall(pick.value);
   }
   for(const t of tasks.filter(t=>t.meetingId===m.id)){const d=text(a,'details','');text(d,'summary',t.title+' · '+names[t.history.at(-1).status]);text(d,'p',t.plan);if(t.eventRef){const e=t.eventRef;text(d,'p','연결 시장 이벤트: '+e.key+' · 관측 '+e.date+' · 확인 '+e.confirmationDate+' · 보고서 v'+e.reportVersion+' · 합성 참고');}if(t.scenarioRef)text(d,'p','연결 보존 전망: '+scenarioLabel(t.scenarioRef)+' · 합성 참고');if(t.contributionRef){const ref=t.contributionRef;text(d,'p','연결 가설: '+ref.title+' · 회의 기준 검토 v'+ref.reviewVersion+' · '+REPORT_CONTRIBUTION_LABELS[ref.status]);const b=text(d,'button','가설 원본 열기');b.type='button';b.onclick=()=>openOriginal(ref.entryId);}for(const h of t.history){text(d,'p','v'+h.version+' · '+names[h.status]+' · '+h.recordedAt+' · '+h.note);if(h.evidenceId){const b=text(d,'button','연결 연구자료 열기');b.type='button';b.onclick=()=>openOriginal(h.evidenceId);}}text(d,'p','미검증 · 모델 반영 금지');}
  }
  refreshBriefing();
  $('smArchiveExport').disabled=archiveBusy||!meetings.length;$('smArchiveImport').disabled=archiveBusy||meetings.length>0||!reports.length;
  $('smRecord').disabled=archiveBusy||!reports.length;$('smTask').disabled=!meetings.length;$('smDraft').disabled=$('smProgress').disabled=!tasks.length;
 }
 function run(fn){try{if(archiveBusy||!$('srConsent').checked)throw Error('합성 자료 이용 확인 필요');fn();refresh();}catch(e){status.textContent=e.message;}}
 $('smRecord').onclick=()=>run(()=>{const r=getArchive().find(r=>reportKey(r)===$('smReport').value);const m=journal.record(r,{id:crypto.randomUUID(),summary:$('smSummary').value,recordedAt:now(),consent:true});$('smSummary').value='';refresh();$('smMeeting').value=m.id;status.textContent='회의결과 기록 완료 · 현재 탭';});
 $('smMeeting').onchange=refresh;$('smSelect').onchange=refresh;$('smContribution').onchange=refresh;$('smEvent').onchange=refresh;$('smScenario').onchange=refresh;$('srMeeting').addEventListener('toggle',refresh);
 $('smTask').onclick=()=>run(()=>{const source=$('smSource').value,t=journal.addTask($('smMeeting').value,{id:crypto.randomUUID(),title:$('smTitle').value,plan:$('smPlan').value,sourceIds:source?[source]:[],contributionEntryId:$('smContribution').value||null,eventKey:$('smEvent').value||null,scenarioKey:$('smScenario').value||null,records:getRecords(),recordedAt:now(),consent:true});$('smTitle').value=$('smPlan').value='';refresh();$('smSelect').value=t.id;status.textContent='후속 연구과제 등록 완료';});
 $('smDraft').onclick=()=>run(()=>{composeDraft(journal.draft($('smSelect').value,{requestId:crypto.randomUUID(),consent:true}));status.textContent='공동 작성란에 반영 · 미리보기 및 등록 동의 필요';});
 $('smProgress').onclick=()=>run(()=>{journal.progress($('smSelect').value,{status:$('smState').value,note:$('smNote').value,evidenceId:$('smEvidence').value||null,recordedAt:now(),records:getRecords(),consent:true});$('smNote').value='';status.textContent='진행 이력 추가 · 독립 검증 전';});
 $('smArchiveFile').onchange=()=>{archiveEpoch++;archiveBusy=false;refresh();$('smArchiveStatus').textContent='선택 파일 확인 후 복원하세요';};
 $('smArchiveExport').onclick=()=>run(()=>{
  const raw=journal.exportArchive({reports:getArchive(),records:getRecords(),asOf:now(),consent:true});
  const url=URL.createObjectURL(new Blob([JSON.stringify(raw)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-meeting-followup.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('smArchiveStatus').textContent='회의·과제 이력 파일 저장 요청 · 실제 보관 확인 필요';
 });
 $('smArchiveImport').onclick=async()=>{
  const g=++archiveEpoch,f=$('smArchiveFile').files[0];archiveBusy=true;refresh();
  try{
   if(!$('srConsent').checked||!f||f.size>MAX_MEETING_ARCHIVE_BYTES)throw Error('합성 자료 이용 확인 및 8MB 이하 파일 필요');
   const raw=JSON.parse(await f.text());if(g!==archiveEpoch||!$('srConsent').checked)return;
   const result=journal.restoreArchive(raw,{reports:getArchive(),records:getRecords(),asOf:now(),consent:true});
   $('smArchiveFile').value='';$('smArchiveStatus').textContent='회의 '+result.meetingCount+'건 · 과제 '+result.taskCount+'건 복원 · 미검증';
  }catch(e){if(g===archiveEpoch)$('smArchiveStatus').textContent='복원 보류: '+e.message;}
  finally{if(g===archiveEpoch){archiveBusy=false;refresh();}}
 };
 $('srConsent').addEventListener('change',()=>{archiveEpoch++;archiveBusy=false;$('smArchiveFile').value='';$('smArchiveStatus').textContent='';refresh();});
 return {refresh,reset(){archiveEpoch++;archiveBusy=false;$('smArchiveFile').value='';$('smArchiveStatus').textContent='';journal.reset();briefingRoot.replaceChildren();for(const id of ['smSummary','smTitle','smPlan','smNote'])$(id).value='';$('smState').value='open';status.textContent='회의 체험 초기화';refresh();briefingRoot.replaceChildren();briefingStatus.textContent='합성 공동 회의 브리핑 미연결 · 개인 브리핑과 별도';}};
}
