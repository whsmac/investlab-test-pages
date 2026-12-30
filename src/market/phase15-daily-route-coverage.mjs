// Daily handoff across every tracker indicator. References and diagnostics are
// not receipts; this module does not execute a route or request a source.
import {intakeRoutePlan,intakeAuditFeeds} from './phase15-intake-route-plan.mjs';
import {DAILY_OUTCOMES} from './phase15-daily-review.mjs';
import {prepareDailyPrecheck} from './phase15-daily-precheck.mjs';
import {preparePublicSourceQueue,attachSourceQueueAudit,sourceQueueTargetAction} from './phase15-public-source-queue.mjs';
import {mergePublicResearchHistory,publicResearchHistoryDayStatus} from './phase15-public-research-history.mjs';

export function prepareDailyRouteCoverage({preparedAt,publicHistory=null,publicResearch=null,parsedAudit=null}={}){
 const pre=prepareDailyPrecheck({preparedAt,publicHistory,publicResearch});
 // Use the same validated current-day notes in readiness and source tasks.
 // A standalone note can contribute review counts, not an actual ledger row.
 const history=pre.publicHistory??(publicResearch?mergePublicResearchHistory([publicResearch],{knownAt:preparedAt}):null);
 const routes=intakeRoutePlan(),prior=new Map(pre.items.map(r=>[r.id,r]));
 if(routes.length!==47||prior.size!==47||routes.some(r=>!prior.has(r.id)))throw Error('daily-route-coverage-mismatch');
 if(parsedAudit&&(!parsedAudit.items||parsedAudit.completedAt>preparedAt||
   new Date(Date.parse(parsedAudit.completedAt)+9*3600000).toISOString().slice(0,10)!==pre.checkedOn))throw Error('daily-route-audit-day');
 const base=preparePublicSourceQueue({knownAt:preparedAt,publicHistory:pre.publicHistory??publicHistory,publicResearch:pre.publicHistory?null:publicResearch});
 const queue=parsedAudit?attachSourceQueueAudit(base,parsedAudit):base;
 const items=routes.map(r=>{
  const p=prior.get(r.id),checks=parsedAudit?.items.get(r.id)??[];
  const sourceTasks=queue.tasks.flatMap(t=>{
   const target=t.targets.find(x=>x.id===r.id);if(!target)return [];
   const targetAction=sourceQueueTargetAction(t,target);
   // Keep the source-wide no-duplicate action intact; target-specific
   // evidence status supplements it only when different.
   return [{sourceUrl:t.sourceUrl,action:t.action,...(targetAction!==t.action?{targetAction}:{})}];
  });
  const next=p.todayRecorded&&['new-observation','existing-reused','unchanged','not-due'].includes(p.todayRecorded.outcome)?'review-recorded-today-first':
   r.reuseRoute?'reuse-phase-one-first':checks.length?'review-existing-audit-first':
   r.recurringRoute?'use-existing-recurring-route':r.accountFeeds.length?'use-existing-account-route':'review-public-reference';
  return {id:r.id,label:r.label,mode:r.mode,source:r.source,scope:r.scope,cadence:r.registryCadence,
   reuseRoute:r.reuseRoute,recurringRoute:r.recurringRoute,accountFeeds:[...r.accountFeeds],auditFeeds:intakeAuditFeeds(r),
   todayRecorded:p.todayRecorded,previousRecorded:p.previousRecorded,publicHistoryStatus:p.publicHistoryStatus??(history?publicResearchHistoryDayStatus(history,r.id,pre.checkedOn):null),
   audit:{checks:checks.length,omitted:parsedAudit?.itemOmitted.get(r.id)??0,
    observedFeeds:[...new Set(checks.map(c=>c.feed))],completedAt:parsedAudit?.completedAt??null},
   sourceTasks,next};
 });
 return {format:'P15_DAILY_ROUTE_COVERAGE_1',preparedAt,checkedOn:pre.checkedOn,tracked:47,
  uniqueAccountFeeds:new Set(routes.flatMap(r=>r.accountFeeds)).size,uniquePublicSourceTasks:queue.uniqueSourceTasks,
  actualRunToday:pre.actualRunToday,items,collectionExecuted:false,stored:false,formalOutcome:null};
}
const labels={
 'review-recorded-today-first':'당일 기존 기록 우선 대조','reuse-phase-one-first':'기존 보관/1단계 우선',
 'review-existing-audit-first':'현재 수집 진단 우선 대조','use-existing-recurring-route':'기존 정기 경로 사용',
 'use-existing-account-route':'기존 계정 수집 준비 경로 사용','review-public-reference':'공개 참고 경로 검토'
};
export function dailyRouteCoverageSummary(coverage,id){
 const r=coverage?.items.find(x=>x.id===id);if(!r)return null;
 return '일일 경로 · '+labels[r.next]+(r.todayRecorded?' · 당일 보존 기록 '+DAILY_OUTCOMES[r.todayRecorded.outcome]:' · 당일 실행 기록 없음')+(r.accountFeeds.length?' · 준비 feed '+r.accountFeeds.join(', '):'')+
  (r.sourceTasks.length?' · 공개 출처 작업 '+r.sourceTasks.length+'개(공용 출처 중복 요청 금지)':'')+' · 실행/저장 아님';
}
