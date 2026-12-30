import {fngSourceLimit} from './phase15-fng-policy.mjs';
import {currentPublicReferenceIds,reviewFollowup} from './phase15-review-followup.mjs';
import {prepareDailyLanePlan,dailyLaneSummary} from './phase15-daily-lane-plan.mjs';
import {prepareDailyRouteCoverage,dailyRouteCoverageSummary} from './phase15-daily-route-coverage.mjs';
import {parseIntakeRunHistory,compareIntakeRunHistory,intakeRunComparisonSummary} from './phase15-intake-run-index.mjs';
import {preparePublicSourceQueue,attachSourceQueueAudit,sourceQueueSummary} from './phase15-public-source-queue.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory,publicResearchHistorySummary,comparePublicResearchDays,publicResearchDayComparisonSummary} from './phase15-public-research-history.mjs';
import {prepareDailyPrecheck,parseDailyPrecheck} from './phase15-daily-precheck.mjs';
// User-selected metadata only; never calls a source, writes storage or grants acceptance.
import {parsePublicResearchNotes,publicResearchSummary} from './phase15-public-research-notes.mjs';
import {intakeRoutePlan,intakeAuditFeeds,SECTION_AUDIT_FEEDS} from './phase15-intake-route-plan.mjs';
import {safeTrackerAuditUrl} from './phase15-tracker-http-route.mjs';
import {prepareTrackerDailyRun,DAILY_OUTCOMES} from './phase15-daily-review.mjs';
import {isoDay} from './phase15-account-daily.mjs';
import {validAuditDate} from './phase15-intake-audit-dates.mjs';
import {validReviewIssues,reviewIssueSummary} from './phase15-intake-audit-issues.mjs';
const plan=intakeRoutePlan(),byId=new Map(plan.map(r=>[r.id,r]));
const validToken=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(x);
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const check=x=>{if(!x)throw Error('invalid-intake-audit-preview');};
function parseAudit(raw,now=Date.now()){
 const p=raw?.trackerAudit??raw;
 check(p?.format==='P15_TRACKER_INTAKE_AUDIT_1'&&p.stored===false&&p.formalOutcome===null&&utc(p.completedAt)&&Date.parse(p.completedAt)<=now&&Array.isArray(p.items)&&p.items.length===plan.length);
 const result=new Map(),sectionChecks=new Map(),sectionOmitted=new Map(),itemOmitted=new Map();
 function parseChecks(r,feeds){
  check(r.stored===false&&r.formalOutcome===null&&Array.isArray(r.checks)&&r.checks.length<=150);
  return r.checks.map(c=>{
   check(c&&feeds.includes(c.feed)&&validToken(c.status)&&c.stored===false&&['shared-feed','indicator'].includes(c.scope));
   check(['보고','추정','전망','보고/추정','보고/환산 추정'].includes(c.kind));
   check(c.httpStatus===null||Number.isInteger(c.httpStatus)&&c.httpStatus>=300&&c.httpStatus<=599);
   check(c.retrievedAt===null||utc(c.retrievedAt)&&Date.parse(c.retrievedAt)<=Date.parse(p.completedAt));
   const httpObservedAt=c.httpObservedAt??null;
   check(httpObservedAt===null||c.httpStatus!==null&&utc(httpObservedAt)&&Date.parse(httpObservedAt)<=Date.parse(p.completedAt)&&typeof c.reusedHttpFailure==='boolean');
   check(c.reusedHttpFailure===undefined||httpObservedAt!==null);
   const sourceUrl=safeTrackerAuditUrl(c.sourceUrl),date=x=>{if(x===null)return null;check(validAuditDate(x,p.completedAt,{feed:c.feed,source:sourceUrl}));return x;};
   const period=c.period??null;check(period===null||typeof period==='string'&&/^20\d\d-Q[1-4]$/.test(period)&&period<=p.completedAt.slice(0,4)+'-Q'+Math.ceil(Number(p.completedAt.slice(5,7))/3));
   const targetPeriod=c.targetPeriod??null;check(targetPeriod===null||typeof targetPeriod==='string'&&/^20\d\d-Q[1-4]$/.test(targetPeriod));
   const omittedWindows=c.omittedWindows??0;check(Number.isSafeInteger(omittedWindows)&&omittedWindows>=0);
   const reason=c.reason??null,candidates=c.candidates??null,role=c.role??null;
   const updated=c.sourceUpdatedAt??null,next=c.nextReleaseOn??null,common=c.overlapCount??null,differences=c.differenceCount??null;
   check(role===null||role==='comparison'&&['vix','vixfred','giwcomp','giwsox'].includes(c.feed)||role==='comparison-status'&&c.feed==='vixfred'||role==='source-status'&&['hy','sentiment','crypto-fng'].includes(c.feed));
   // The existing shared FNG reader emits source-specific failure diagnostics.
   // They are neither separate observations nor proof of a successful intake.
   if(role==='source-status'&&c.feed==='crypto-fng'){
    check(fngSourceLimit(sourceUrl)===1);
    if(c.status==='shared-response-conflict')check(reason==='same-date-conflict'&&utc(c.retrievedAt)&&isoDay(c.sourceThrough)&&validAuditDate(c.sourceThrough,c.retrievedAt,{feed:c.feed,source:sourceUrl}));
    else if(c.status==='shared-response-checked-withheld')check(reason==='paired-source-review'&&utc(c.retrievedAt)&&isoDay(c.sourceThrough)&&validAuditDate(c.sourceThrough,c.retrievedAt,{feed:c.feed,source:sourceUrl}));
    else check(c.status==='shared-response-review'&&['shared-response-invalid','source-gate-mismatch'].includes(reason));
   }
   check(updated===null||utc(updated)&&Date.parse(updated)<=Date.parse(p.completedAt));
   check(next===null||isoDay(next));
   check([common,differences].every(n=>n===null||Number.isSafeInteger(n)&&n>=0)&&!(common!==null&&differences!==null&&differences>common));
   const indexComparison=role==='comparison'&&['giwcomp','giwsox'].includes(c.feed);
   check(role!=='source-status'&&role!=='comparison-status'&&!indexComparison||c.observation===null);
   if(indexComparison){
    check(common!==null&&differences!==null&&c.reason==='published-precision-two-decimals'&&
     (common===0?c.sourceThrough===null:isoDay(c.sourceThrough)));
    if(sourceUrl){const u=new URL(sourceUrl);check(u.origin==='https://indexes.nasdaqomx.com'&&u.pathname==='/Index/ExportHistory/'+c.feed.slice(3).toUpperCase());}
   }

   check(reason===null||validToken(reason));
   check(candidates===null||Number.isSafeInteger(candidates)&&candidates>=0);
   const peerAt=c.peerRetrievedAt??null;check(peerAt===null||utc(peerAt)&&Date.parse(peerAt)<=Date.parse(p.completedAt));
   const issues=c.reviewIssues;check(issues===undefined||validReviewIssues(issues));
   return {feed:c.feed,status:c.status,...(issues?{reviewIssues:issues.map(r=>[...r])}:{}),scope:c.scope,httpStatus:c.httpStatus,...(httpObservedAt?{httpObservedAt,reusedHttpFailure:c.reusedHttpFailure}:{}),kind:c.kind,sourceUrl,reason,candidates,role,sourceUpdatedAt:updated,nextReleaseOn:next,overlapCount:common,differenceCount:differences,
    peerSourceUrl:safeTrackerAuditUrl(c.peerSourceUrl),peerRetrievedAt:peerAt,period,targetPeriod,omittedWindows,membership:date(c.membership??null),
    observation:date(c.observation),reportDay:date(c.reportDay??null),sourceThrough:date(c.sourceThrough),publishedOn:date(c.publishedOn),retrievedAt:c.retrievedAt};
  });
 }
 for(const r of p.items){
  const def=byId.get(r?.id);check(def&&!result.has(r.id));
  const omitted=r.omittedChecks??0;check(Number.isSafeInteger(omitted)&&omitted>=0&&(!omitted||r.checks?.length>0));
  result.set(r.id,parseChecks(r,intakeAuditFeeds(def)));itemOmitted.set(r.id,omitted);
 }
 if(p.sections!==undefined){
  check(Array.isArray(p.sections)&&p.sections.length===Object.keys(SECTION_AUDIT_FEEDS).length);
  for(const r of p.sections){
   check(r&&Object.hasOwn(SECTION_AUDIT_FEEDS,r.id)&&!sectionChecks.has(r.id)&&Number.isSafeInteger(r.omittedChecks)&&r.omittedChecks>=0);
   sectionChecks.set(r.id,parseChecks(r,SECTION_AUDIT_FEEDS[r.id]));sectionOmitted.set(r.id,r.omittedChecks);
  }
 }
 return {completedAt:p.completedAt,items:result,sectionChecks,sectionOmitted,itemOmitted};
}
// A prepared daily review is a read-only local overlay, never the committed daily ledger.
const kst=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,10);
const researchMap=items=>{const map=new Map();for(const r of items){if(!map.has(r.id))map.set(r.id,[]);map.get(r.id).push(r);}return map;};
// The standalone history and precheck use the same queue builder as a
// collector draft, but never attach actual collector checks.
function standaloneResearchContext({knownAt,publicHistory=null,publicResearch=null}){
 const day=kst(knownAt);
 return {sourceQueue:day>='2026-12-30'?preparePublicSourceQueue({knownAt,publicHistory,publicResearch}):null,
  dayComparison:publicHistory?comparePublicResearchDays(publicHistory,day):null};
}
function parsePreview(raw,now=Date.now()){
 if(raw?.format==='P15_INTAKE_RUN_HISTORY_1'){
  const history=parseIntakeRunHistory(raw,now),current=history.runs.at(-1);check(current);
  return {completedAt:current.completedAt,items:new Map(plan.map(r=>[r.id,[]])),sectionChecks:new Map(),researchOnly:true,
   intakeRunHistory:history,intakeRunComparison:compareIntakeRunHistory(history,current.completedAt,now)};
 }
 if(raw?.format==='P15_PUBLIC_REVIEW_HISTORY_1'){
  const p=parsePublicResearchHistory(raw,now);return {completedAt:p.knownAt,items:new Map(plan.map(r=>[r.id,[]])),sectionChecks:new Map(),researchOnly:true,researchHistory:p,...standaloneResearchContext({knownAt:p.knownAt,publicHistory:p})};
 }
 if(['P15_DAILY_PRECHECK_1','P15_DAILY_PRECHECK_2'].includes(raw?.format)){
  const p=parseDailyPrecheck(raw,now),notes=[...p.items.flatMap(r=>r.publicNotes),...p.sectionPublicNotes];
  return {completedAt:p.preparedAt,items:new Map(plan.map(r=>[r.id,[]])),sectionChecks:new Map(),research:researchMap(notes),researchOnly:true,
   researchHistory:p.publicHistory??null,...standaloneResearchContext({knownAt:p.preparedAt,publicHistory:p.publicHistory??null,
    publicResearch:p.publicHistory?null:{format:'P15_PUBLIC_REVIEW_NOTES_1',completedAt:p.preparedAt,checkedOn:p.checkedOn,stored:false,formalOutcome:null,items:notes}}),precheck:{checkedOn:p.checkedOn,actualRunToday:p.actualRunToday,items:new Map(p.items.map(r=>[r.id,r])),cumulative:p.format==='P15_DAILY_PRECHECK_2'}};
 }
 if(raw?.format==='P15_PUBLIC_REVIEW_NOTES_1'){
  const p=parsePublicResearchNotes(raw,now);return {completedAt:p.completedAt,items:new Map(plan.map(r=>[r.id,[]])),sectionChecks:new Map(),research:researchMap(p.items),researchOnly:true,...standaloneResearchContext({knownAt:p.completedAt,publicResearch:p})};
 }
 if(!['P15_DAILY_REVIEW_DRAFT_1','P15_DAILY_REVIEW_DRAFT_2','P15_DAILY_REVIEW_DRAFT_3'].includes(raw?.format))return parseAudit(raw,now);
 check(raw.notRecorded===true&&raw.stored===false&&raw.formalOutcome===null&&utc(raw.auditCompletedAt)&&
  Number.isSafeInteger(raw.suppliedDecisions)&&raw.suppliedDecisions>=0&&raw.suppliedDecisions<=47&&Array.isArray(raw.followups)&&raw.followups.length<=47);
 const prepared=prepareTrackerDailyRun(raw.draft);
 check(utc(prepared.completedAt)&&Date.parse(prepared.completedAt)<=now&&prepared.completedAt>=raw.auditCompletedAt&&kst(prepared.completedAt)===kst(raw.auditCompletedAt));
 const entries=new Map(prepared.items.map(r=>[r.id,r]));
 const research=raw.publicResearch===undefined?new Map():researchMap(parsePublicResearchNotes(raw.publicResearch,now).items);
 if(raw.publicResearch!==undefined)check(raw.publicResearch.completedAt===prepared.completedAt);
 const currentPolicy=raw.format==='P15_DAILY_REVIEW_DRAFT_3';
 const cumulative=currentPolicy||raw.format==='P15_DAILY_REVIEW_DRAFT_2';
 check(cumulative?(raw.publicHistory!==undefined&&raw.publicResearch===undefined):raw.publicHistory===undefined);
 const history=cumulative?parsePublicResearchHistory(raw.publicHistory,Date.parse(prepared.completedAt)):null;
 const historyIds=new Set(history?.references.map(r=>r.id)??[]);
 const todayIds=currentPolicy?currentPublicReferenceIds(history,prepared.checkedOn):new Set();
 if(currentPolicy)check(todayIds.size>0);
 const context={directIds:new Set(research.keys()),todayIds,historyIds};
 const nextAction=(id,checks,otherPath)=>reviewFollowup(id,checks,otherPath,context);
 const followups=new Map();
 for(const f of raw.followups){
  const def=byId.get(f?.id);
  check(def&&!followups.has(f.id)&&entries.get(f.id)?.outcome==='not-checked'&&Array.isArray(f.checks));
  const otherPath=def.reuseRoute??def.recurringRoute??null;
  check(f.otherPath===otherPath&&f.action===nextAction(f.id,f.checks,otherPath));
  followups.set(f.id,f.action);
 }
 const implied=prepared.items.filter(r=>!followups.has(r.id)&&r.outcome!=='offline-only').map(r=>r.id);
 const confirmed=raw.confirmedIds??implied;
 check(Array.isArray(confirmed)&&confirmed.length===raw.suppliedDecisions&&new Set(confirmed).size===confirmed.length&&confirmed.every(id=>entries.has(id)&&!followups.has(id)));
 const confirmedSet=new Set(confirmed);
 check(prepared.items.every(r=>followups.has(r.id)||confirmedSet.has(r.id)||r.outcome==='offline-only'));
 // B283 older files included only the followup checks; retain that compatibility.
 const base=raw.trackerAudit??{format:'P15_TRACKER_INTAKE_AUDIT_1',completedAt:raw.auditCompletedAt,stored:false,formalOutcome:null,
  items:plan.map(r=>({id:r.id,stored:false,formalOutcome:null,checks:raw.followups.find(f=>f.id===r.id)?.checks??[]}))};
 const parsed=parseAudit(base,now);
 check(parsed.completedAt===raw.auditCompletedAt);
 for(const [id,action] of followups){
  const def=byId.get(id),other=def.reuseRoute??def.recurringRoute??null;
  check(action===nextAction(id,parsed.items.get(id),other));
 }
 const previous=prepareDailyPrecheck({preparedAt:prepared.completedAt});
 const priorRecorded=new Map(previous.items.map(r=>[r.id,{today:r.todayRecorded,prior:r.previousRecorded}]));
 // A supplied 'not-checked' decision is still an unattempted item. Keep
 // archive-confirmed IDs and serialized followups intact, but include it in the
 // actionable preview with a route re-derived from the validated audit.
 const pendingReview=new Map();
 for(const r of prepared.items){
  if(r.outcome!=='not-checked')continue;
  const def=byId.get(r.id),action=followups.get(r.id)??nextAction(r.id,parsed.items.get(r.id),def.reuseRoute??def.recurringRoute??null);
  // Older serialized instructions do not encode account preparation lanes.
  // The preview can point to the existing route without changing any archive.
  pendingReview.set(r.id,action==='review-public-source'&&def.accountFeeds.length?'review-existing-account-route':action);
 }
 const decisions=new Map(prepared.items.map(r=>[r.id,{outcome:r.outcome,observedOn:r.observedOn,supplied:confirmedSet.has(r.id),followup:pendingReview.get(r.id)??null}]));
 const sourceQueue=prepared.checkedOn>='2026-12-30'?attachSourceQueueAudit(preparePublicSourceQueue({knownAt:prepared.completedAt,publicHistory:history,publicResearch:raw.publicResearch??null}),parsed):null;
 return {...parsed,research,researchHistory:history,sourceQueue,dayComparison:history?comparePublicResearchDays(history,prepared.checkedOn):null,reviewDraft:{checkedOn:prepared.checkedOn,reviewedAt:prepared.completedAt,suppliedDecisions:confirmed.length,followups,pendingReview,decisions,priorRecorded}};
}
// Attach a computed overlay; legacy files keep their exact original format.
export function parseIntakeAuditPreview(raw,now=Date.now()){
 const p=parsePreview(raw,now),preparedAt=p.reviewDraft?.reviewedAt??p.completedAt;
 if(kst(preparedAt)<'2026-12-30'||p.intakeRunHistory)return p;
 const history=p.researchHistory??null;
 const notes=[...(p.research?.values()??[])].flat();
 const publicResearch=!history&&notes.length?{format:'P15_PUBLIC_REVIEW_NOTES_1',completedAt:preparedAt,checkedOn:kst(preparedAt),stored:false,formalOutcome:null,items:notes}:null;
 const routeCoverage=prepareDailyRouteCoverage({preparedAt,publicHistory:history,publicResearch,parsedAudit:p.researchOnly?null:p});
 return {...p,routeCoverage,lanePlan:prepareDailyLanePlan(routeCoverage)};
}
export function dailyRouteSummary(reader,id){const d=reader.view().data;return [dailyRouteCoverageSummary(d?.routeCoverage,id),dailyLaneSummary(d?.lanePlan,id)].filter(Boolean).join(' / ')||null;}
const followupLabels={'review-existing-audit':'기존 수집 진단 검토','review-existing-route':'기존 수집 경로 검토','review-existing-account-route':'기존 계정 준비 경로 우선 대조','review-public-source':'공개 출처 확인','review-public-reference':'별도 공개자료 비교 검토','review-prior-public-reference':'누적 공개자료 대조 후 새 공개 자료 필요 여부 확인'};
export function dailyDraftSummary(reader,id){
 const data=reader.view().data,prep=data?.precheck?.items.get(id);
 if(prep){
  const labels={'reuse-existing-first':'기존 보관/1단계 우선','review-separate-references':'별도 공개자료 검토','check-existing-recurring-route':'기존 정기 경로 확인','check-public-route':'공개 출처 확인','offline-only':'온라인 수집 제외'};
  const previous=prep.previousRecorded,current=prep.todayRecorded,h=prep.publicHistoryStatus;
  return '사전 준비표 · '+labels[prep.preparation]+' · '+(current?'당시 기록된 당일 결과 '+DAILY_OUTCOMES[current.outcome]:'준비 시점 당일 실제 기록 없음')+(previous?' · 직전 '+previous.checkedOn+' '+DAILY_OUTCOMES[previous.outcome]+(previous.observedOn?' · 관측 '+previous.observedOn:'')+(previous.sourceUrl?' · 출처 '+previous.sourceUrl:''):'')+(h?' · 누적 근거 '+h.uniqueReferences+'개 · 당일 기존 기록 대조 '+h.archiveToday+'개 · 당일 공개 원문 점검 기록 '+h.publicToday+'개'+(h.lastPublicDay?' · 마지막 공개 점검일 '+h.lastPublicDay:'')+' · 누적 기록은 당일 수집을 대체하지 않음':'')+' · 새 실행/저장 아님';
 }
 const draft=data?.reviewDraft,r=draft?.decisions.get(id);
 if(!r)return null;
 const prior=draft.priorRecorded?.get(id),previous=prior?.prior;
 return '미기록 점검 초안 · '+(r.supplied?'입력된 검토 의견: '+DAILY_OUTCOMES[r.outcome]+(r.outcome==='not-checked'&&r.followup?' · 다음: '+followupLabels[r.followup]:''):'다음: '+(followupLabels[r.followup]??DAILY_OUTCOMES[r.outcome]))+(r.observedOn?' · 관측 '+r.observedOn:'')+(prior?.today?' · 기존 당일 기록 '+DAILY_OUTCOMES[prior.today.outcome]:' · 기존 당일 실행 기록 없음')+(previous?' · 직전 '+previous.checkedOn+' '+DAILY_OUTCOMES[previous.outcome]+(previous.observedOn?' · 관측 '+previous.observedOn:'')+(previous.sourceUrl?' · 출처 '+previous.sourceUrl:''):'')+' · 실제 점검 판정 아님';
}
export function createIntakeAuditPreview({clock=Date.now,onChange=()=>{}}={}){
 let state={status:'idle',data:null},generation=0;
 async function open(file){return openMany([file]);}
 async function openMany(files){
  const g=++generation;state={status:'loading',data:null};onChange();
  try{
   check(Array.isArray(files)&&files.length>0&&files.length<=40&&files.every(file=>file&&/\.json$/i.test(file.name)&&Number.isSafeInteger(file.size)&&file.size>0)&&files.reduce((n,f)=>n+f.size,0)<=2*1024*1024);
   const raws=[];
   for(const f of files){const bytes=await f.arrayBuffer();check(bytes.byteLength===f.size);if(g!==generation)return;raws.push(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));}
   const now=clock();
   if(raws.length>1)check(raws.every(r=>['P15_PUBLIC_REVIEW_NOTES_1','P15_PUBLIC_REVIEW_HISTORY_1'].includes(r?.format)));
   const parsed=parseIntakeAuditPreview(raws.length===1?raws[0]:mergePublicResearchHistory(raws,{knownAt:new Date(now).toISOString()}),now);
   if(g!==generation)return;
   const history=parsed.researchHistory??(raws.length===1&&raws[0]?.format==='P15_PUBLIC_REVIEW_NOTES_1'?mergePublicResearchHistory(raws,{knownAt:new Date(now).toISOString()}):null);
   let output=null;
   if(history){
    const text=JSON.stringify(history)+'\n',day=new Date(Date.parse(history.knownAt)+9*3600000).toISOString().slice(0,10);
    if(new TextEncoder().encode(text).length<=2*1024*1024)output={filename:'phase15-public-review-history-'+day+'.json',text};
   }
   state={status:'ready',data:history&&!parsed.dayComparison?{...parsed,dayComparison:comparePublicResearchDays(history,kst(parsed.completedAt))}:parsed,historyDownload:output};
  }catch{if(g!==generation)return;state={status:'error',data:null};}
  onChange();
 }
 function clear({notify=true}={}){generation++;state={status:'idle',data:null};if(notify)onChange();}
 function exportHistory(){return state.status==='ready'?state.historyDownload??null:null;}
 return {view:()=>state,open,openMany,clear,exportHistory};
}
export function intakeAuditSummary(reader,id){
 const state=reader.view();if(!state.data)return null;
 const history=state.data.researchHistory?publicResearchHistorySummary(state.data.researchHistory,id):null;
 const notes=state.data.research?.get(id)??[],researchMemo=history??(notes.length?'별도 공개자료 점검 기록 · '+notes.map(publicResearchSummary).join(' / ')+ ' · 실제 계정 저장/정식 판정 아님':null);
 const diagCompare=intakeRunComparisonSummary(state.data.intakeRunComparison,id),queue=sourceQueueSummary(state.data.sourceQueue,id),compare=publicResearchDayComparisonSummary(state.data.dayComparison,id),memo=[researchMemo,compare,queue,diagCompare].filter(Boolean).join(' / ')||null;
 if(state.data.researchOnly)return memo;
 const checks=state.data.items.get(id)??state.data.sectionChecks?.get(id);if(!checks)return memo;
 if(!checks.length)return memo??'선택한 계정 수집 진단에 해당 경로 근거 없음 · 별도 경로/미점검';
 return checks.map(c=>[c.feed,c.role==='comparison'?'비교 원천':c.role==='comparison-status'?'비교 원천 공표 진단':c.role==='source-status'?'별도 원천 상태 진단':null,c.scope==='shared-feed'?'공용 경로':'지표 경로',c.status,c.kind,c.sourceUrl?'출처 '+c.sourceUrl:null,c.peerSourceUrl?'짝 원천 '+c.peerSourceUrl:null,c.peerRetrievedAt?'짝 원천 조회 '+c.peerRetrievedAt:null,c.period?'대상 분기 '+c.period:null,c.targetPeriod?'보고 대상 분기 '+c.targetPeriod:null,c.membership?'구성 기준 '+c.membership:null,c.omittedWindows?'추가 구간 '+c.omittedWindows+'개 원본 진단 참조':null,c.httpStatus===402?'HTTP 402 결제 요구':c.httpStatus?'HTTP '+c.httpStatus:null,c.httpObservedAt?'HTTP 확인 '+c.httpObservedAt:null,c.reusedHttpFailure?'직전 HTTP 결과 재사용':null,c.reason?'사유 '+c.reason:null,reviewIssueSummary(c.reviewIssues)||null,c.candidates!==null?'준비 후보 '+c.candidates+'건':null,c.observation?'관측 '+c.observation:null,c.reportDay?'보고서 기준 '+c.reportDay:null,c.sourceThrough?(c.role==='comparison'&&['giwcomp','giwsox'].includes(c.feed)?'공통 비교 마지막 날짜 ':'원천 범위 ')+c.sourceThrough:null,c.publishedOn?'발표 '+c.publishedOn:null,c.sourceUpdatedAt?'원천 갱신 '+c.sourceUpdatedAt:null,c.nextReleaseOn?'다음 공표 예정 '+c.nextReleaseOn:null,c.overlapCount!==null?'비교 '+c.overlapCount+'건':null,c.differenceCount!==null?'불일치 '+c.differenceCount+'건':null,c.retrievedAt?'조회 '+c.retrievedAt:null].filter(Boolean).join(' · ')).join(' / ')+((state.data.itemOmitted?.get(id)??state.data.sectionOmitted?.get(id))?' · 추가 '+(state.data.itemOmitted?.get(id)??state.data.sectionOmitted?.get(id))+'건 원본 진단 참조':'')+' · 계정 저장 확인 아님'+(memo?' / '+memo:'');
}
