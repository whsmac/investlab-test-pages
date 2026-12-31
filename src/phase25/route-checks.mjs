import {reviewIssueSummary} from '../market/phase15-intake-audit-issues.mjs';
import b638 from './reviewed-b638.mjs';
import {priorValuation,pairedValuation} from './valuation-signal.mjs';
import wts from './reviewed-wts.mjs';
import {wtsEvidence} from './sox-sensitivity.mjs';
import dramPrior from './reviewed-dram-prior.mjs';
import {DRAM_SPOT_PRIOR_REPORT as priorSpot,priorMemorySpotEvidence} from '../market/phase15-memory-spot-prior-report.mjs';
import hedge from './reviewed-hedge.mjs';
import {hedgeFundEvidence} from '../market/phase15-hedge-fund-public-reference.mjs';
import ndxCdx from './reviewed-ndx-cdx.mjs';
import {prepareDailyLanePlan,dailyLaneSummary} from '../market/phase15-daily-lane-plan.mjs';
import soxHbm from './reviewed-sox-hbm.mjs';
import {prepareDailyRouteCoverage,dailyRouteCoverageSummary} from '../market/phase15-daily-route-coverage.mjs';
import {inventoryReferences,inventoryOpen,pcCorroboration,leadTimeSource,ndxReferences,cdxSettlement} from '../market/phase15-muse-b224-evidence.mjs';
import muse from './reviewed-muse.mjs';
import {intakeRunComparisonSummary} from '../market/phase15-intake-run-index.mjs';
import publicChecks from './reviewed-public-checks.mjs';
import memoryNotes from './reviewed-memory-notes.mjs';
import {preparePublicSourceQueue,attachSourceQueueAudit} from '../market/phase15-public-source-queue.mjs';
import {mergePublicResearchHistory,comparePublicResearchDays,publicResearchDayComparisonSummary} from '../market/phase15-public-research-history.mjs';
import {parseCumulativeReviewSummary} from '../market/phase15-cumulative-review-summary.mjs';
import references from './reviewed-references.mjs';
import archive from './reviewed-notes.mjs';
import {parsePublicResearchNotes,publicResearchSummary,publicResearchReportDate} from '../market/phase15-public-research-notes.mjs';
import {reviewPanel} from './review-panel.mjs';
import {createIntakeAuditPreview,parseIntakeAuditPreview,intakeAuditSummary,dailyDraftSummary,dailyRouteSummary} from '../market/phase15-intake-audit-preview.mjs';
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
export function sourceReview(history=null,knownAt=new Date().toISOString(),audit=null){
 const files=[archive];
 if(Date.parse(knownAt)>=Date.parse(references.completedAt))files.push(references);
 if(Date.parse(knownAt)>=Date.parse(memoryNotes.completedAt))files.push(memoryNotes);
 if(Date.parse(knownAt)>=Date.parse(publicChecks.completedAt))files.push(publicChecks);
 if(Date.parse(knownAt)>=Date.parse(muse.completedAt))files.push(muse);
 const daily=Date.parse(knownAt)>=Date.parse(soxHbm.completedAt);
 if(daily)files.push(soxHbm);
 const grouped=Date.parse(knownAt)>=Date.parse(ndxCdx.completedAt);
 if(grouped)files.push(ndxCdx);
 if(Date.parse(knownAt)>=Date.parse(hedge.completedAt))files.push(hedge);
 if(Date.parse(knownAt)>=Date.parse(dramPrior.completedAt))files.push(dramPrior);
 if(wtsEvidence(Date.parse(knownAt)))files.push(wts);
 const prior=priorValuation(Date.parse(knownAt));
 if(prior)files.push(prior.review);
 if(Date.parse(knownAt)>=Date.parse(b638.completedAt))files.push(b638);
 if(history)files.push(history);
 const publicHistory=mergePublicResearchHistory(files,{knownAt});
 const queue=preparePublicSourceQueue({knownAt,publicHistory});
 const sameDay=audit?.itemOmitted&&audit.sectionOmitted&&new Date(Date.parse(audit.completedAt)+9*3600000).toISOString().slice(0,10)===queue.checkedOn;
 const routes=daily?prepareDailyRouteCoverage({preparedAt:knownAt,publicHistory,parsedAudit:sameDay?audit:null}):null;
 const comparison=comparePublicResearchDays(publicHistory,publicHistory.days.at(-1).day);
 const refs=publicHistory.references;
 return {queue,routes,lanes:grouped?prepareDailyLanePlan(routes):null,comparison,total:refs.length,published:refs.filter(publicResearchReportDate).length,dated:refs.filter(r=>r.asOf).length};
}

export function sourceQueue(history,knownAt){
 return sourceReview(history,knownAt).queue;
}

// The handoff describes nearby metrics. None are interchangeable with
// supplier quantities, NDX net margins or comparable CDX quotes.
export function museDetail(item){
 if(item.id==='inventory'){
  const periods={'micron-accounting':'2026-12-03','samsung-accounting':'2026-09-30','sk-accounting':'2026-09','distribution-dram':'2026-04'};
  const refs=inventoryReferences.filter(x=>x.url===item.sourceUrl&&(periods[x.id]??null)===item.asOf&&x.kind.startsWith(item.kind));
  if(refs.length)return refs.map(r=>[r.population,r.metric,r.value,r.kind,r.basis,r.publication,r.source,r.note].filter(Boolean).join(' · ')).join(' / ');
  if(item.sourceUrl===pcCorroboration.url)return [pcCorroboration.source,pcCorroboration.publication,pcCorroboration.note].join(' · ');
  if(item.sourceUrl===leadTimeSource)return inventoryOpen[3];
 }
 if(item.id==='nasdaq100_growth_margin'){
  const r=ndxReferences.find(x=>x.url===item.sourceUrl);
  if(r)return [r.title,r.value,'전망 추정',r.basis,r.source,'순이익률로 사용하지 않음'].join(' · ');
 }
 const c=cdxSettlement;
 if(item.id==='cdx_hy'&&item.sourceUrl===c.url)return [c.instrument,c.valuation+' 기준',c.publication+' 발표',c.source,c.rawPrice,c.unit,'보고 · HY47V2 호가로 사용하거나 bp로 변환하지 않음'].join(' · ');
 return null;
}

export function routeChecks(box,rows){
 function research(parent,items,title,isMuse=false){
  const notes=fold(parent,title+' · '+items.length+'건');
  el(notes,'small','점검 시각은 원천 기준일과 구분합니다. 출처 대조용이며 새 관측값으로 사용하지 않습니다.');
  if(isMuse)el(notes,'small','2026-12-29 Muse 전달 참고판 · 원문 재조회 없음 · 회사 회계 재고, 구매처, 유통 재고와 납기는 공급사별 수량과 구분합니다.');
  for(const item of items){
   const label=rows.find(r=>r.route.id===item.id)?.route.label??'공급사 재고';
   const line=el(notes,'p',label+' · '+publicResearchSummary(item));
   line.style.overflowWrap='anywhere';
   const detail=isMuse&&museDetail(item);
   if(detail)el(notes,'small',detail).style.overflowWrap='anywhere';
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
 if(Date.parse(muse.completedAt)<=Date.now())
  research(box,parsePublicResearchNotes(muse).items,'제안 v76 · 1.5 B417 Muse 출처 대조',true);
 if(Date.now()>=Date.parse(soxHbm.completedAt))
  research(box,parsePublicResearchNotes(soxHbm).items,'제안 v78 · 1.5 B423 SOX·HBM 점검');
 if(Date.now()>=Date.parse(ndxCdx.completedAt))
  research(box,parsePublicResearchNotes(ndxCdx).items,'제안 v82 · 1.5 B429 나스닥100 선행 P/E·CDX 대조');
 if(Date.now()>=Date.parse(b638.completedAt))
  research(box,parsePublicResearchNotes(b638).items,"제안 v224 · 1.5 B638 추가 출처 대조");
 if(Date.now()>=Date.parse(hedge.completedAt)){
  const [report]=hedgeFundEvidence('institutional_buying');
  const view=fold(box,'제안 v97 · '+report.title);
  el(view,'p',report.detail.replaceAll(';','.'));
  el(view,'a',report.source).href=report.url;
  el(view,'small','1.5 B461 · '+hedge.completedAt+' 확인 · 기관 매수 전망이나 CTA 신호에 추가하지 않습니다.');
 }
 const pair=pairedValuation(Date.now());
 if(pair){
  const view=fold(box,'제안 v128 · 1.5 B536 같은 보고서의 선행 P/E 비교');
  el(view,'p',pair.text);
  el(view,'a',pair.source).href=pair.url;
 }
 const prior=priorValuation(Date.now());
 if(prior){
  const view=fold(box,'제안 v113 · 1.5 B509 나스닥100 선행 P/E 보도');
  el(view,'p',prior.text);
  el(view,'a',prior.source).href=prior.url;
  el(view,'small',prior.review.completedAt+' 확인 · 기존 EPS 기사 재사용 · 일별 배수 입력 제외');
 }
 const sox=wtsEvidence(Date.now());
 if(sox){
  const view=fold(box,'제안 v109 · 1.5 B500 SOX 선행 P/E');
  el(view,'p',sox.text);
  el(view,'a',sox.source).href=sox.url;
  el(view,'small',sox.checked+' 확인 · 일별 관측값에 미포함');
 }
 if(Date.now()>=Date.parse(dramPrior.completedAt)){
  const view=fold(box,'제안 v98 · 1.5 B467 DRAM 과거 현물 평균');
  for(const item of priorMemorySpotEvidence('dram_price'))el(view,'p',item.detail);
  el(view,'a',priorSpot.source).href=priorSpot.url;
  el(view,'small','12/9 보도 · 12/14 갱신 · '+dramPrior.completedAt+' 확인 · 12/14 두 규격만 시각 확인');
  el(view,'a','DRAMeXchange 과거 게시판').href=priorSpot.corroboration;
 }
 const panel=fold(box,'기존 1.5 수집 결과 대조 · 선택 사항');
 el(panel,'small','1.5 수집 진단·누적 진단 인덱스, 공개자료 기록, 사전 준비표 또는 일일 검토 초안 JSON을 이 탭에서만 읽습니다. 파일을 저장하거나 전망·CSV에 반영하지 않습니다. 창을 숨기거나 닫으면 해제됩니다.');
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
   review=sourceReview(history,undefined,audit);
   q=review.queue;
   if(audit?.itemOmitted&&audit.sectionOmitted)q=attachSourceQueueAudit(q,audit);
  }catch{
   el(queueBox,'p','출처 대조 보류 · 기존 보관 근거와 선택한 기록의 시각 및 중복 근거를 확인하세요.');
   return;
  }
  if(review.routes){
   const plan=review.routes;
   const panel=fold(queueBox,'제안 v78 · 47개 지표의 일일 경로와 모델 활용');
   el(panel,'small',plan.checkedOn+' KST · 중복 제외 계정 경로 '+plan.uniqueAccountFeeds+'개 · 공개 주소 '+plan.uniquePublicSourceTasks+'곳 · 당일 진단만 우선순위에 반영합니다. 수집·저장 결과가 아닙니다.');
   const labels={'review-recorded-today-first':'당일 기존 기록','reuse-phase-one-first':'1단계 재사용','review-existing-audit-first':'당일 수집 진단','use-existing-recurring-route':'기존 정기 경로','use-existing-account-route':'계정 준비 경로','review-public-reference':'공개 참고 경로'};
   if(review.lanes){
    const {reuseGroups,recurringGroups,accountGroups}=review.lanes;
    el(panel,'small','제안 v83 · 1단계 재사용 '+reuseGroups.length+'그룹 · 정기 '+recurringGroups.length+'그룹 · 공표판 '+recurringGroups.flatMap(g=>g.lanes).length+'개 · 계정 준비 '+accountGroups.length+'개');
   }
   const lookup=new Map(rows.map(r=>[r.route.id,r]));
   for(const [key,label] of Object.entries(labels)){
    const list=plan.items.filter(r=>r.next===key);
    if(!list.length)continue;
    const group=fold(panel,label+' '+list.length+'개 · 공개 수치 미사용 '+list.filter(r=>!lookup.get(r.id)?.input).length+'개');
    for(const r of list){
     const row=lookup.get(r.id);
     el(group,'p',[r.label,row?.role,r.source,dailyRouteCoverageSummary(plan,r.id),dailyLaneSummary(review.lanes,r.id)].filter(Boolean).join(' · ')).style.overflowWrap='anywhere';
    }
   }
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
    for(const c of t.collectorChecks??[])el(detail,'small',sourceCheckText(c));
    if(t.collectorChecksOmitted)el(detail,'small','지표 진단 '+t.collectorChecksOmitted+'건 생략 · 원본 참조');
   }
  }
 }
 drawQueue();
 const sections=el(panel,'div');
 let selected,queueDay;
 const reader=createIntakeAuditPreview({onChange:()=>draw(true),parse:parseReviewFile});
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
 function draw(changed=false){
  const {data,status:state}=reader.view();
  // The daily source queue depends on the file and KST day, not the selected row.
  const day=Math.floor((Date.now()+9*3600000)/86400000);
  if(changed||queueDay!==day){
   const snapshot=reader.exportHistory();
   drawQueue(data?.researchHistory??(snapshot?JSON.parse(snapshot.text):null),data);
   queueDay=day;
  }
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
   if(selected)line.textContent=[selected.label,dailyRouteSummary(reader,selected.id),dailyDraftSummary(reader,selected.id),intakeAuditSummary(reader,selected.id)].filter(Boolean).join(' · ');
   return;
  }
  if(data.intakeRunComparison){
   const c=data.intakeRunComparison;
   status.textContent='제안 v77 · 누적 수집 진단 '+data.intakeRunHistory.runs.length+'회 · '+c.checkedOn+' 당일 '+c.sameDayRunCount+'회 · 직전 기록일 '+(c.previousCheckedOn??'없음');
   const flagged=new Set(c.items.filter(({current:r})=>r.httpFailures||r.omitted).map(x=>x.id));
   const groups=[['확인 필요',rows.filter(r=>flagged.has(r.route.id))],['기타 지표',rows.filter(r=>!flagged.has(r.route.id))]];
   el(sections,'small','HTTP 오류 또는 진단 생략이 있는 지표를 먼저 표시합니다. 재수집하지 않으며 시장값·전망 적격 여부를 판정하지 않습니다.');
   for(const [title,list] of groups){
    if(!list.length)continue;
    const view=fold(sections,title+' '+list.length+'개');
    for(const {route,role} of list)el(view,'p',route.label+' · '+role+' · '+intakeRunComparisonSummary(c,route.id)).style.overflowWrap='anywhere';
   }
   for(const {id} of c.sections)el(sections,'small',({contracts_table:'계약가격 표',contracts_band:'계약가격 범위',inventory:'공급사 재고'})[id]+' · '+intakeRunComparisonSummary(c,id));
   if(selected)line.textContent=selected.label+' · '+intakeRunComparisonSummary(c,selected.id);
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
  if(selected)line.textContent=[selected.label,dailyRouteSummary(reader,selected.id),intakeAuditSummary(reader,selected.id),dailyDraftSummary(reader,selected.id)].filter(Boolean).join(' · ');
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


export function sourceCheckText(c){
 const field=(name,value)=>value==null?null:name+' '+value;
 if(c.role==='paired-source')return ['제안 v231 · 비교 출처 확인',c.feed,field('조회',c.retrievedAt),
  field('비교한 원천',c.pairedCheckSourceUrl),field('원천 조회',c.pairedCheckRetrievedAt),
  field('공통 건수',c.overlapCount),field('불일치',c.differenceCount),'관측값 제외'].filter(Boolean).join(' · ');
 return [c.feed,c.status,field('HTTP',c.httpStatus),field('HTTP 확인',c.httpObservedAt),
  c.reusedHttpFailure?'기존 실패 기록 재사용':null,c.reason,reviewIssueSummary(c.reviewIssues),c.kind,
  field('확인 문서',c.collectorSourceUrl),field('관측',c.observation),field('보고서 기준',c.reportDay),field('조회',c.retrievedAt),
  field(c.role==='comparison'?'비교 종료':'원천 범위',c.sourceThrough),
  field('원천 갱신',c.sourceUpdatedAt),field('발표',c.publishedOn),field('다음 공표',c.nextReleaseOn),
  field('분기',c.period),field('대상 분기',c.targetPeriod),field('구성 기준',c.membership),
  field('비교 출처',c.peerSourceUrl),field('비교 출처 조회',c.peerRetrievedAt),
  field('공통 건수',c.overlapCount),field('불일치',c.differenceCount)].filter(Boolean).join(' · ');
}
