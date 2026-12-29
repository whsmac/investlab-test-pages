import publicChecks from './reviewed-public-checks.mjs';
import memoryNotes from './reviewed-memory-notes.mjs';
import {preparePublicSourceQueue,attachSourceQueueAudit} from '../market/phase15-public-source-queue.mjs';
import {mergePublicResearchHistory,comparePublicResearchDays,publicResearchDayComparisonSummary} from '../market/phase15-public-research-history.mjs';
import {parseCumulativeReviewSummary} from '../market/phase15-cumulative-review-summary.mjs';
import references from './reviewed-references.mjs';
import archive from './reviewed-notes.mjs';
import {parsePublicResearchNotes,publicResearchSummary,publicResearchReportDate} from '../market/phase15-public-research-notes.mjs';
import {reviewPanel} from './review-panel.mjs';
import {createIntakeAuditPreview,parseIntakeAuditPreview,intakeAuditSummary,dailyDraftSummary} from '../market/phase15-intake-audit-preview.mjs';
import {el,fold} from './ui.mjs';

export function parseReviewFile(raw,now){
 if(raw?.format!=='P15_CUMULATIVE_REVIEW_SUMMARY_1')return parseIntakeAuditPreview(raw,now);
 const day=new Date(now+9*3600000).toISOString().slice(0,10);
 return {tracker:parseCumulativeReviewSummary(raw,day)};
}

const nextLabels={'tracker-input-missing':'트래커 행 없음','basis-review':'기준일 확인',
 'review-exceptions':'차이·보류 검토','compare-existing-first':'기존 자료 우선 대조'};
function trackerLine(row,item){
 const dates=r=>r.days?r.first+' ~ '+r.last+' ('+r.days+'일)':'없음';
 return [row.route.label,row.role,nextLabels[item.next],'입력 '+item.inputRows+'행',
  '관측 '+dates(item.observation),'판본 '+dates(item.edition),
  '보고 대조 일치 '+item.reportMatches+' · 차이 '+item.reportDifferences+' · 충돌 '+item.reportConflicts+' · 기준 미확인 '+item.reportBasisGaps,
  '이력 예외 '+item.historyExceptionGroups+'그룹 · 보류 '+item.historyHeldGroups+'그룹'].join(' · ');
}

// Inspect only existing 1.5 exports. Never re-run collection or promote
// an intake attempt to an observation, a paid entitlement or a forecast.
export function sourceReview(history=null,knownAt=new Date().toISOString()){
 const files=[archive];
 if(Date.parse(knownAt)>=Date.parse(references.completedAt))files.push(references);
 if(Date.parse(knownAt)>=Date.parse(memoryNotes.completedAt))files.push(memoryNotes);
 if(Date.parse(knownAt)>=Date.parse(publicChecks.completedAt))files.push(publicChecks);
 if(history)files.push(history);
 const publicHistory=mergePublicResearchHistory(files,{knownAt});
 const queue=preparePublicSourceQueue({knownAt,publicHistory});
 const comparison=comparePublicResearchDays(publicHistory,publicHistory.days.at(-1).day);
 const refs=publicHistory.references;
 return {queue,comparison,total:refs.length,published:refs.filter(publicResearchReportDate).length,dated:refs.filter(r=>r.asOf).length};
}

export function sourceQueue(history,knownAt){
 return sourceReview(history,knownAt).queue;
}

export function routeChecks(box,rows){
 function research(parent,items,title){
  const notes=fold(parent,title+' · '+items.length+'건');
  el(notes,'small','점검 시각은 원천 기준일과 구분합니다. 출처 대조용이며 새 관측값으로 사용하지 않습니다.');
  for(const item of items){
   const label=rows.find(r=>r.route.id===item.id)?.route.label??'공급사 재고';
   const line=el(notes,'p',label+' · '+publicResearchSummary(item));
   line.style.overflowWrap='anywhere';
  }
 }
 if(Date.parse(archive.completedAt)<=Date.now())
  research(box,parsePublicResearchNotes(archive).items,'제안 · 1.5 B307 출처 대조 기록');
 if(Date.parse(references.completedAt)<=Date.now())
  research(box,parsePublicResearchNotes(references).items,'제안 v57 · 1.5 B382 보관 출처 대조');
 if(Date.parse(memoryNotes.completedAt)<=Date.now())
  research(box,parsePublicResearchNotes(memoryNotes).items,'제안 v61 · 1.5 B391 CTA·메모리 출처 대조');
 if(Date.parse(publicChecks.completedAt)<=Date.now())
  research(box,parsePublicResearchNotes(publicChecks).items,'제안 v70 · 1.5 B404 ICE·Markets.com 원문 점검');
 const panel=fold(box,'기존 1.5 수집 결과 대조 · 선택 사항');
 el(panel,'small','1.5 수집 진단, 공개자료 기록, 사전 준비표 또는 일일 검토 초안 JSON을 이 탭에서만 읽습니다. 파일을 저장하거나 전망·CSV에 반영하지 않습니다. 창을 숨기거나 닫으면 해제됩니다.');
 el(panel,'small','제안 v44 · 1.5 B341 누적 대조 요약 JSON 한 개로 현재 모델의 활용 구분과 트래커 대조 상태를 함께 확인합니다.');
 const file=el(el(panel,'label','수집 진단 파일 '),'input');
 el(panel,'small','제안 · 1.5 누적 출처 대조는 누적 파일 하나 또는 누적·개별 공개자료 기록 최대 40개(합계 2 MiB)를 선택하세요.');
 file.multiple=true;file.type='file';file.accept='.json';file.style.maxWidth='100%';
 const status=el(panel,'p'),line=el(panel,'p');
 status.setAttribute('aria-live','polite');
 const queueBox=el(panel,'div');
 function drawQueue(history,audit){
  queueBox.replaceChildren();
  if(Date.now()<Date.parse('2026-12-29T17:47:30.457Z'))return;
  let q,review;
  try{
   review=sourceReview(history);
   q=review.queue;
   if(audit?.itemOmitted&&audit.sectionOmitted)q=attachSourceQueueAudit(q,audit);
  }catch{
   el(queueBox,'p','출처 대조 보류 · 기존 보관 근거와 선택한 기록의 시각 및 중복 근거를 확인하세요.');
   return;
  }
  const {comparison,total,published,dated}=review;
  const summary=fold(queueBox,'제안 v66 · 누적 근거 '+total+'건 · 발표일 확인 '+published+'건 · 기준일 확인 '+dated+'건');
  el(summary,'small','마지막 기록일 '+comparison.day+' KST · 보관 대조 '+comparison.totals.archiveToday+'건 · 공개 원문 점검 '+comparison.totals.publicToday+'건 · 점검일과 발표일을 원천 기준일로 대체하지 않습니다.');
  for(const r of comparison.rows){
   const note=publicResearchDayComparisonSummary(comparison,r.id);
   if(note)el(summary,'p',(rows.find(x=>x.route.id===r.id)?.route.label??'공급사 재고')+' · '+note);
  }
  const view=fold(queueBox,'제안 v53 · 중복 제외 출처 '+q.uniqueSourceTasks+'곳');
  el(view,'small',q.checkedOn+' KST · 기존 보관 근거와 선택한 공개 이력 기준입니다. 주소별로 묶어 표시하며 접속하거나 수집하지 않습니다.');
  if(q.omittedArticleSourceTasks)el(view,'small','추가 기사 주소 '+q.omittedArticleSourceTasks+'곳 생략 · 누적 기록 참조');
  if(q.auditCompletedAt)el(view,'small','제안 v56 · 진단 완료 '+q.auditCompletedAt+' · 지표와 주소가 모두 같은 진단만 표시합니다. 접근 실패는 결제 요구로 판정하지 않습니다.');
  const actions={'review-access-failure-no-bypass':'접근 실패 검토','review-rate-limit-existing-attempt':'요청 제한 검토',
   'review-existing-collector-evidence-first':'기존 수집 진단 확인','skip-paid-detail':'유료 원표 제외','reuse-collector-output-first':'기존 수집 결과 우선',
   'reuse-today-public-evidence-first':'당일 공개 대조 재사용','review-existing-before-new-check':'보관 근거 우선','review-free-public-reference':'공개 출처 확인 후보'};
  for(const task of q.tasks){
   const detail=fold(view,actions[task.action]+' · '+task.sourceUrl);
   detail.style.overflowWrap='anywhere';
   for(const t of task.targets){
    const row=rows.find(r=>r.route.id===t.id);
    el(detail,'p',[row?.route.label??'공급사 재고',row?.role,t.definition,t.method,t.referenceAsOf??'기준일 미확인',t.kind,t.reason].filter(Boolean).join(' · '));
    for(const ref of t.reviewedReferences??[])el(detail,'small',publicResearchSummary({...ref,id:t.id,sourceUrl:task.sourceUrl}));
    if(t.omittedReferences)el(detail,'small','근거 '+t.omittedReferences+'건 생략 · 누적 기록 참조');
    for(const c of t.collectorChecks??[])el(detail,'small',[c.feed,c.status,c.httpStatus?'HTTP '+c.httpStatus:null,c.reason,c.kind,c.observation,c.reportDay,c.retrievedAt].filter(Boolean).join(' · '));
    if(t.collectorChecksOmitted)el(detail,'small','지표 진단 '+t.collectorChecksOmitted+'건 생략 · 원본 참조');
   }
  }
 }
 drawQueue();
 const sections=el(panel,'div');
 let selected;
 const reader=createIntakeAuditPreview({onChange:draw,parse:parseReviewFile});
 function historyPanel(history){
   if(history){
    status.textContent+=' · 중복 제외 근거 '+history.uniqueReferences+'건 · 새 관측 0건';
    for(const d of history.days)
     el(sections,'small',d.day+' · 보관본 대조 '+d.archiveReferences+'건 · 공개 원문 점검 '+d.publicReferences+'건');
    for(const item of history.items.filter(r=>r.uniqueReferences)){
     const name=rows.find(r=>r.route.id===item.id)?.route.label??(item.id==='inventory'?'공급사 재고':item.id);
     const view=fold(sections,name+' · 근거 '+item.uniqueReferences+'건');
     el(view,'p',intakeAuditSummary(reader,item.id)).style.overflowWrap='anywhere';
    }
   }
 }
 function draw(){
  const {data,status:state}=reader.view();
  const snapshot=reader.exportHistory();
  drawQueue(data?.researchHistory??(snapshot?JSON.parse(snapshot.text):null),data);
  line.textContent='';sections.replaceChildren();
  if(!data){
   status.textContent=state==='error'?'1.5 진단 형식과 완료 시각, 47개 항목을 확인하세요.':state==='loading'?'읽는 중…':'';
   return;
  }
  if(data.tracker){
   const t=data.tracker;
   status.textContent=t.checkedOn+' · 트래커 대조 요약 47개 · 원본 '+t.rawTrackerRows+'행 · 중복 '+t.duplicateTrackerRows+'행 · 대조 대상 '+t.trackerTotal+'행';
   el(sections,'small','원천 수치와 출처는 원래 1.5 자료에서 확인하세요. 날짜와 건수만 대조하며 수치 일치나 모델 적격을 판정하지 않습니다.');
   const lookup=new Map(rows.map(r=>[r.route.id,r]));
   for(const next of ['review-exceptions','basis-review','compare-existing-first','tracker-input-missing']){
    const group=t.items.filter(x=>x.next===next);
    if(!group.length)continue;
    const view=fold(sections,nextLabels[next]+' '+group.length+'개 · 공개 수치 미사용 '+group.filter(x=>!lookup.get(x.id).input).length+'개');
    for(const item of group)el(view,'p',trackerLine(lookup.get(item.id),item));
   }
   for(const part of t.sections)el(sections,'small',(part.id==='dram'?'DRAM':'SSD·NAND')+' 계약표 · 별도 대조 '+part.localReportComparedGroups+'그룹 · 예외 '+part.localReportExceptionGroups+'그룹');
   if(selected)line.textContent=trackerLine(lookup.get(selected.id),t.items.find(x=>x.id===selected.id));
   return;
  }
  if(data.research?.size)research(sections,[...data.research.values()].flat(),'파일의 공개자료 대조 기록');
  if(data.precheck){
   const prep=data.precheck;
   const unused=rows.filter(r=>!r.input);
   status.textContent=prep.checkedOn+' · 사전 준비표 47개 · 공개 수치 미사용 '+unused.length+'개 · 준비표 자체는 수집을 실행하지 않습니다.';
   if(prep.cumulative)historyPanel(data.researchHistory);
   const list=fold(sections,'미사용 지표별 기존 자료 확인');
   for(const {route} of unused)el(list,'p',route.label+' · '+dailyDraftSummary(reader,route.id));
   if(selected)line.textContent=[selected.label,dailyDraftSummary(reader,selected.id),intakeAuditSummary(reader,selected.id)].filter(Boolean).join(' · ');
   return;
  }
  if(data.researchOnly){
   status.textContent=data.completedAt+' · 공개자료 기록 전용 · 수집 진단 없음';
   historyPanel(data.researchHistory);
   if(selected)line.textContent=intakeAuditSummary(reader,selected.id);
   return;
  }
  const checked=rows.filter(r=>data.items.get(r.route.id).length);
  const blocked=(c)=>[401,402,403,429].includes(c.httpStatus);
  const auxiliary=checked.filter(r=>data.items.get(r.route.id).some(c=>c.role&&blocked(c)));
  const conflicts=checked.filter(r=>data.items.get(r.route.id).some(c=>c.differenceCount>0));
  const payment=checked.filter(r=>data.items.get(r.route.id).some(c=>!c.role&&c.httpStatus===402));
  const denied=checked.filter(r=>data.items.get(r.route.id).some(c=>!c.role&&[401,403,429].includes(c.httpStatus)));
  const labels=list=>list.map(r=>r.route.label).join(', ')||'없음';
  status.textContent=data.completedAt+' · 진단 기록 '+checked.length+'/47 · HTTP 402 결제 요구 경로 '+labels(payment)+' · 인증·접근·빈도 제한 경로 '+labels(denied)+' · 경로 상태만 표시하며 지표 확보 여부와 구분합니다.';
  if(auxiliary.length)status.textContent+=' 비교·공표 진단 경로 제한 '+labels(auxiliary)+' · 기본 수집 경로와 별도입니다.';
  if(conflicts.length)status.textContent+=' 원천 대조값 불일치 '+labels(conflicts)+' · 시각과 판본 확인 필요.';
  const omitted=[...(data.itemOmitted?.values()??[]),...(data.sectionOmitted?.values()??[])].reduce((sum,n)=>sum+n,0);
  if(omitted)status.textContent+=' 상세 진단 '+omitted+'건이 생략되어 전체 오류와 결제 여부는 원본에서 확인해야 합니다.';
  if(data.sectionChecks?.size){
   const group=fold(sections,'반도체 계약가격과 재고 진단 · 지표 수 제외');
   el(group,'small','계약가격 표와 범위는 같은 수집 경로입니다. 보도 기준일·대상 분기는 실제 재고 관측일과 구분합니다.');
   for(const [id,label] of [['contracts_table','계약가격 표·범위'],['inventory','공급사 재고·수량']]){
    el(group,'p',label+' · '+intakeAuditSummary(reader,id));
   }
   if(intakeAuditSummary(reader,'contracts_table')!==intakeAuditSummary(reader,'contracts_band'))
    el(group,'p','계약가격 범위 별도 기록 · '+intakeAuditSummary(reader,'contracts_band'));
  }
  const draft=data.reviewDraft;
  if(draft){
   if(data.researchHistory)historyPanel(data.researchHistory);
   const missing=rows.filter(r=>!r.input&&draft.followups.has(r.route.id));
   status.textContent+=' '+draft.checkedOn+' 미기록 초안 · 검토 의견 '+draft.suppliedDecisions+'개 · 후속 확인 '+draft.followups.size+'개';
   for(const [key,label] of [['review-existing-audit','기존 진단 대조'],['review-public-reference','공개자료 대조'],['review-prior-public-reference','누적 공개자료 대조'],['review-existing-route','기존 경로 확인'],['review-public-source','공개 출처 확인']]){
    const list=missing.filter(r=>draft.followups.get(r.route.id)===key);
    if(list.length)status.textContent+=' · 공개 수치 미사용 중 '+label+' '+list.length+'개 ('+labels(list)+')';
   }
  }
  if(selected)line.textContent=[selected.label,intakeAuditSummary(reader,selected.id),dailyDraftSummary(reader,selected.id)].filter(Boolean).join(' · ');
 }
 function clear(){file.value='';reader.clear();}
 file.onchange=()=>{const files=Array.from(file.files);file.value='';if(files.length)reader.openMany(files);else clear();};
 el(panel,'button','진단 해제').onclick=clear;
 panel.ontoggle=()=>{if(!panel.open)clear();};
 const clearReview=reviewPanel(box);
 const reset=()=>{clear();clearReview();};
 box.ontoggle=()=>{if(!box.open)reset();};
 const hidden=()=>{if(document.hidden)reset();};
 document.addEventListener('visibilitychange',hidden);
 window.addEventListener('pagehide',reset);
 return {select(route){selected=route;draw();},dispose(){
  document.removeEventListener('visibilitychange',hidden);
  window.removeEventListener('pagehide',reset);
  reset();
 }};
}
