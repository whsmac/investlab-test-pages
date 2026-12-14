import {createMeetingFollowup} from '../analysis/shared-meeting-followup.mjs';
import {REPORT_CONTRIBUTION_LABELS} from '../analysis/shared-report-demo.mjs';
const $=id=>document.getElementById(id);
const names={open:'미해결','in-progress':'연구 중','review-requested':'검토 요청 (미검증)'};
export function attachMeetingFollowup({getArchive,getRecords,openOriginal,composeDraft}){
 const journal=createMeetingFollowup(),status=$('smStatus'),now=()=>new Date().toISOString();
 const text=(parent,tag,value)=>{const e=document.createElement(tag);e.textContent=value;parent.append(e);return e;};
 function options(id,rows){const s=$(id),old=s.value;s.replaceChildren(...rows.map(([v,l])=>new Option(l,v)));if(rows.some(([v])=>v===old))s.value=old;}
 const reportKey=r=>JSON.stringify([r.id,r.version]);
 function refresh(){
  const {meetings,tasks}=journal.list(),reports=getArchive().filter(r=>r.kind!=='daily'),records=getRecords(),by=new Map(records.map(r=>[r.id,r]));
  options('smReport',reports.map(r=>[reportKey(r),r.label+' · '+r.end+' · v'+r.version]));
  options('smMeeting',meetings.map(m=>[m.id,m.period+' · v'+m.reportVersion+' · '+m.summary.slice(0,60)]));
  const m=meetings.find(x=>x.id===$('smMeeting').value);
  options('smSource',[['','연결 원본 없음'],...(m?.sourceIds??[]).map(id=>[id,by.get(id)?.title||id])]);
  options('smContribution',[['','가설 검토 연결 없음'],...(m?.contributionRefs??[]).filter(x=>!tasks.some(t=>t.meetingId===m.id&&t.contributionRef?.entryId===x.entryId)).map(x=>[x.entryId,x.title+' · v'+x.reviewVersion+' · '+REPORT_CONTRIBUTION_LABELS[x.status]])]);
  const ref=m?.contributionRefs?.find(x=>x.entryId===$('smContribution').value);
  $('smContributionInfo').textContent=ref?'회의 기준 검토 v'+ref.reviewVersion+' · '+ref.reviewAsOf+' · '+ref.ticker+' · '+ref.horizonDays+'일 · 동일 표본 '+ref.n+'/'+ref.plannedCount+'건 · 미검증':'선택한 보고서의 가설 검토만 연결 가능';
  options('smSelect',tasks.map(t=>[t.id,t.title+' · '+names[t.history.at(-1).status]]));
  options('smEvidence',[['','연결 자료 없음'],...records.filter(r=>r.body.includes('연구과제 ID: '+$('smSelect').value)).map(r=>[r.id,r.title||r.id])]);
  const root=$('smHistory');root.replaceChildren();
  for(const m of meetings){const a=text(root,'article','');a.className='claim';text(a,'h4','회의결과 · '+m.period+' · 보고서 v'+m.reportVersion);text(a,'p',m.summary);text(a,'p','기록 '+m.recordedAt);
   for(const t of tasks.filter(t=>t.meetingId===m.id)){const d=text(a,'details','');text(d,'summary',t.title+' · '+names[t.history.at(-1).status]);text(d,'p',t.plan);if(t.contributionRef){const ref=t.contributionRef;text(d,'p','연결 가설: '+ref.title+' · 회의 기준 검토 v'+ref.reviewVersion+' · '+REPORT_CONTRIBUTION_LABELS[ref.status]);const b=text(d,'button','가설 원본 열기');b.type='button';b.onclick=()=>openOriginal(ref.entryId);}for(const h of t.history){text(d,'p','v'+h.version+' · '+names[h.status]+' · '+h.recordedAt+' · '+h.note);if(h.evidenceId){const b=text(d,'button','연결 연구자료 열기');b.type='button';b.onclick=()=>openOriginal(h.evidenceId);}}text(d,'p','미검증 · 모델 반영 금지');}
  }
  $('smRecord').disabled=!reports.length;$('smTask').disabled=!meetings.length;$('smDraft').disabled=$('smProgress').disabled=!tasks.length;
 }
 function run(fn){try{if(!$('srConsent').checked)throw Error('합성 자료 이용 확인 필요');fn();refresh();}catch(e){status.textContent=e.message;}}
 $('smRecord').onclick=()=>run(()=>{const r=getArchive().find(r=>reportKey(r)===$('smReport').value);const m=journal.record(r,{id:crypto.randomUUID(),summary:$('smSummary').value,recordedAt:now(),consent:true});$('smSummary').value='';refresh();$('smMeeting').value=m.id;status.textContent='회의결과 기록 완료 · 현재 탭';});
 $('smMeeting').onchange=refresh;$('smSelect').onchange=refresh;$('smContribution').onchange=refresh;$('srMeeting').addEventListener('toggle',refresh);
 $('smTask').onclick=()=>run(()=>{const source=$('smSource').value,t=journal.addTask($('smMeeting').value,{id:crypto.randomUUID(),title:$('smTitle').value,plan:$('smPlan').value,sourceIds:source?[source]:[],contributionEntryId:$('smContribution').value||null,records:getRecords(),recordedAt:now(),consent:true});$('smTitle').value=$('smPlan').value='';refresh();$('smSelect').value=t.id;status.textContent='후속 연구과제 등록 완료';});
 $('smDraft').onclick=()=>run(()=>{composeDraft(journal.draft($('smSelect').value,{requestId:crypto.randomUUID(),consent:true}));status.textContent='공동 작성란에 반영 · 미리보기 및 등록 동의 필요';});
 $('smProgress').onclick=()=>run(()=>{journal.progress($('smSelect').value,{status:$('smState').value,note:$('smNote').value,evidenceId:$('smEvidence').value||null,recordedAt:now(),records:getRecords(),consent:true});$('smNote').value='';status.textContent='진행 이력 추가 · 독립 검증 전';});
 return {refresh,reset(){journal.reset();for(const id of ['smSummary','smTitle','smPlan','smNote'])$(id).value='';$('smState').value='open';status.textContent='회의 체험 초기화';refresh();}};
}
