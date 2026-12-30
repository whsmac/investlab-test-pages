// Read-only daily research handoff: one exact public link per source task.
// Existing reference metadata is not a fetched response or market observation.
import {buildTrackerSourceGapRegister} from './phase15-tracker-source-gap-register.mjs';
import {publicResearchUrl} from './phase15-public-research-notes.mjs';
import {FED_PE_REPORT_URL} from './phase15-account-fsr.mjs';
const collectorLinks=new Set([
 'https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics',
 'https://www.dramexchange.com/',
 'https://irates.today/credit.html',
 'https://irates.today/cds_series.json',
 'https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4'
]);
export function preparePublicSourceQueue({knownAt,publicHistory=null,publicResearch=null}={}){
 const register=buildTrackerSourceGapRegister({knownAt,publicHistory,publicResearch});
 const history=register.publicHistory,day=register.checkedOn,groups=new Map();
 const base=[...register.items.filter(x=>x.gap),...register.sections];
 // Current-day separately recorded editions may add known publisher article
 // URLs, but yesterday's archived article is not a new daily lookup task.
 const candidates=[];
 for(const r of base){
  const refs=history?history.references.filter(n=>n.id===r.id):[];
  const notes=r.sourceNotes??[];
  const todayByUrl=new Map();
  const add=n=>{const a=todayByUrl.get(n.sourceUrl)??[];a.push(n);todayByUrl.set(n.sourceUrl,a);};
  for(const n of refs){
   for(const [days,at,origin] of [['archiveDays','lastArchiveAt','archive-review'],['publicDays','lastPublicAt','public-check']])
    if(n[days].includes(day))add({id:n.id,sourceUrl:n.sourceUrl,asOf:n.asOf,kind:n.kind,outcome:n.outcome,reason:n.reason,origin,checkedAt:n[at]});
  }
  for(const n of notes)add(n);
  const fixed=new Map((r.gap.reference?.links??[]).filter(link=>publicResearchUrl(r.id,link.url)).map(link=>[link.url,link]));
  for(const [url,link] of fixed)candidates.push({r,link,refs,notes,today:todayByUrl.get(url)??[],dynamic:false});
  for(const [url,today] of todayByUrl)if(!fixed.has(url)&&publicResearchUrl(r.id,url))
   candidates.push({r,link:{url,method:'별도 확보/점검한 공개 기사 참고',access:'개인 참고 · 정의 미대조'},refs,notes,today,dynamic:true});
 }
 // Fixed routes always retained; bounded new article tasks are additional
 // review convenience. Every original note remains in the cumulative file.
 const dynamic=candidates.filter(x=>x.dynamic).sort((a,b)=>{
  const last=x=>x.today.map(n=>n.checkedAt).sort().at(-1);
  return last(b).localeCompare(last(a))||a.link.url.localeCompare(b.link.url)||a.r.id.localeCompare(b.r.id);
 });
 const fixedUrls=new Set(candidates.filter(x=>!x.dynamic).map(x=>x.link.url)),added=new Set(),omitted=new Set();
 for(const x of dynamic)if(!fixedUrls.has(x.link.url)&&!added.has(x.link.url)){
  if(added.size<100)added.add(x.link.url);else omitted.add(x.link.url);
 }
 for(const {r,link,refs,notes,today,dynamic:isArticle} of [...candidates.filter(x=>!x.dynamic),...dynamic]){
  if(isArticle&&!fixedUrls.has(link.url)&&!added.has(link.url))continue;
  const rows=refs.filter(n=>n.sourceUrl===link.url),localNotes=notes.filter(n=>n.sourceUrl===link.url);
  const publicToday=today.some(n=>n.origin==='public-check'),archiveToday=today.some(n=>n.origin==='archive-review');
  const paid=link.access?.includes('유료 원표 제외')||rows.some(n=>n.outcome==='payment-required')||localNotes.some(n=>n.outcome==='payment-required');
  const g=groups.get(link.url)??{sourceUrl:link.url,targets:[]};
  const unique=[...new Map(today.map(n=>[JSON.stringify([n.asOf,n.kind,n.outcome,n.reason,n.origin,n.checkedAt]),n])).values()].sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt));
  const reviewedReferences=unique.slice(0,12).map(({asOf,kind,outcome,reason,origin,checkedAt})=>({asOf,kind,outcome,reason,origin,checkedAt}));
  const dates=[...new Set(today.map(n=>n.asOf))],kinds=[...new Set(today.map(n=>n.kind))];
  g.targets.push({id:r.id,definition:r.gap.required,reason:r.gap.reason,referenceAsOf:isArticle?(dates.length===1?dates[0]:null):r.gap.reference.asOf,kind:isArticle?(kinds.length===1?kinds[0]:null):r.gap.reference.kind,
   method:link.method,access:link.access??null,publicToday:!!publicToday,archiveToday:!!archiveToday,paid:!!paid,
   ...(reviewedReferences.length?{reviewedReferences,omittedReferences:unique.length-reviewedReferences.length}:{}),...(isArticle?{recordedArticle:true}:{})});
  groups.set(link.url,g);
 }
 const tasks=[...groups.values()].map(g=>{
  const paid=g.targets.some(t=>t.paid),publicToday=g.targets.some(t=>t.publicToday),archiveToday=g.targets.some(t=>t.archiveToday);
  const action=paid?'skip-paid-detail':publicToday?'reuse-today-public-evidence-first':collectorLinks.has(g.sourceUrl)?'reuse-collector-output-first':archiveToday?'review-existing-before-new-check':'review-free-public-reference';
  return {...g,action};
 });
 return {format:'P15_PUBLIC_SOURCE_QUEUE_1',checkedOn:day,preparedAt:knownAt,tracked:47,explicitGapCount:register.explicitGapCount,
  targetsWithLinks:new Set(tasks.flatMap(t=>t.targets.map(x=>x.id))).size,uniqueSourceTasks:tasks.length,...(omitted.size?{omittedArticleSourceTasks:omitted.size}:{}),tasks,
  vix:register.items.find(x=>x.id==='vix').approvedReference,collectionExecuted:false,stored:false,formalOutcome:null};
}

// Only called with a source queue and the already validated audit preview.
export function attachSourceQueueAudit(base,parsed){
 const stable=x=>JSON.stringify(x);
 const tasks=base.tasks.map(task=>{
  const targets=task.targets.map(target=>{
   const rows=parsed.items.get(target.id)??parsed.sectionChecks.get(target.id)??[];
   const comparison=r=>({
    ...(Number.isSafeInteger(r.overlapCount)&&r.overlapCount>=0?{overlapCount:r.overlapCount}:{}),
    ...(Number.isSafeInteger(r.differenceCount)&&r.differenceCount>=0?{differenceCount:r.differenceCount}:{})
   });
   const matching=rows.flatMap(r=>{
    // The HTTP audit uses the document URL; the fixed reference points to
    // its exact Figure 1.4. Do not generalize this to other fragments,
    // editions, or indicators, or imply a successful figure parse on failure.
    const fsrDocument=target.id==='sp500_forward_pe'&&r.feed==='fsr'&&task.sourceUrl===FED_PE_REPORT_URL&&r.sourceUrl===FED_PE_REPORT_URL.split('#')[0];
    if(r.sourceUrl===task.sourceUrl||fsrDocument)return [{...(fsrDocument?{collectorSourceUrl:r.sourceUrl,sourceMatch:'known-document-fragment'}:{}),feed:r.feed,status:r.status,reason:r.reason,httpStatus:r.httpStatus,
     ...(r.reviewIssues?.length?{reviewIssues:r.reviewIssues.map(x=>[...x])}:{}),...comparison(r),
     ...(r.httpObservedAt?{httpObservedAt:r.httpObservedAt,reusedHttpFailure:r.reusedHttpFailure}:{}),
     retrievedAt:r.retrievedAt,observation:r.observation,reportDay:r.reportDay,kind:r.kind,role:r.role,
     // Preserve actual provenance before deduplicating. Distinct publication,
     // comparison and revision periods must not collapse into one check.
     ...Object.fromEntries(['sourceThrough','sourceUpdatedAt','nextReleaseOn','peerSourceUrl','peerRetrievedAt','period','targetPeriod','publishedOn','membership'].filter(k=>r[k]!=null).map(k=>[k,r[k]])),
     ...(r.omittedWindows>0?{omittedWindows:r.omittedWindows}:{})
    }];
    // A paired response can identify an existing exact source task but is
    // not the primary check's HTTP result, observation or publication.
    if(r.peerSourceUrl===task.sourceUrl&&r.peerRetrievedAt)return [{
     feed:r.feed,status:'paired-source-evidence',comparisonStatus:r.status,reason:null,httpStatus:null,
     retrievedAt:r.peerRetrievedAt,observation:null,reportDay:null,kind:null,role:'paired-source',
     ...(r.sourceUrl?{pairedCheckSourceUrl:r.sourceUrl}:{}),...(r.retrievedAt?{pairedCheckRetrievedAt:r.retrievedAt}:{}),...comparison(r)
    }];
    return [];
   });
   const unique=[...new Map(matching.map(r=>[stable(r),r])).values()];
   return {...target,collectorChecks:unique,collectorChecksOmitted:parsed.itemOmitted.get(target.id)??parsed.sectionOmitted.get(target.id)??0};
  });
  const matches=targets.flatMap(t=>t.collectorChecks);
  const statuses=new Set(matches.map(c=>c.httpStatus));
  // 402 is an observed payment requirement; 401/403 are access failures,
  // not a paywall or a universal claim of unavailability.
  const action=task.action==='skip-paid-detail'||statuses.has(402)?'skip-paid-detail':
   statuses.has(401)||statuses.has(403)?'review-access-failure-no-bypass':
   statuses.has(429)?'review-rate-limit-existing-attempt':
   matches.length?'review-existing-collector-evidence-first':task.action;
  return {...task,targets,action};
 });
 return {...base,format:'P15_RUN_PUBLIC_SOURCE_QUEUE_1',auditCompletedAt:parsed.completedAt,tasks};
}

// Compact status for the existing per-indicator update list, not a result.
const actionLabels={
 'skip-paid-detail':'유료 상세 제외','review-access-failure-no-bypass':'접근 실패 검토','review-rate-limit-existing-attempt':'요청 제한 검토',
 'review-shared-source-for-target':'공용 출처 대상별 대조','review-public-attempt-failed':'공개 원문 접근 실패 기록','review-paired-source-evidence':'짝 출처 비교 근거 대조','review-existing-collector-evidence-first':'수집 진단 우선 대조','reuse-today-public-evidence-first':'당일 공개 근거 우선',
 'reuse-collector-output-first':'기존 수집 경로 우선','review-existing-before-new-check':'기존 자료 우선 대조','review-free-public-reference':'공개 참고 확인'
};
// A source-wide reuse action avoids a second request but does not establish
// evidence for every indicator sharing that URL.
export function sourceQueueTargetAction(task,target){
 const publicAction=()=>{
  if(!target.publicToday)return 'review-shared-source-for-target';
  const checks=target.reviewedReferences?.filter(r=>r.origin==='public-check')??[];
  return checks.length&&!target.omittedReferences&&checks.every(r=>r.outcome==='access-failed')?
   'review-public-attempt-failed':'reuse-today-public-evidence-first';
 };
 if(task.action==='reuse-today-public-evidence-first')return publicAction();
 if(task.action==='review-existing-collector-evidence-first'){
  if(!target.collectorChecks?.length)return publicAction();
  if(target.collectorChecks.every(c=>c.role==='paired-source'))return 'review-paired-source-evidence';
 }
 return task.action;
}
export function sourceQueueSummary(queue,id){
 const count=new Map();
 for(const task of queue?.tasks??[])if(task.targets.some(t=>t.id===id)){
  const label=actionLabels[sourceQueueTargetAction(task,task.targets.find(t=>t.id===id))];if(label)count.set(label,(count.get(label)??0)+1);
 }
 if(!count.size)return null;
 return '출처 작업표 · '+[...count].map(([label,n])=>label+' '+n+'개').join(' · ')+' · 신규 수집/정식 판정 아님';
}
