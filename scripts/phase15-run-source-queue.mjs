// Combine the current run's sanitized diagnostic with the fixed source worklist.
// No new network calls or formal observations; never match by host alone.
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
const stable=x=>JSON.stringify(x);
export function prepareRunSourceQueue({trackerAudit,publicHistory=null,completedAt=trackerAudit?.completedAt}={}){
 if(trackerAudit?.format!=='P15_TRACKER_INTAKE_AUDIT_1'||trackerAudit.completedAt!==completedAt)throw Error('invalid-source-queue-audit');
 const parsed=parseIntakeAuditPreview(trackerAudit,Date.parse(completedAt));
 const base=preparePublicSourceQueue({knownAt:completedAt,publicHistory});
 const tasks=base.tasks.map(task=>{
  const targets=task.targets.map(target=>{
   const rows=parsed.items.get(target.id)??parsed.sectionChecks.get(target.id)??[];
   const matching=rows.filter(r=>r.sourceUrl===task.sourceUrl).map(r=>({feed:r.feed,status:r.status,reason:r.reason,httpStatus:r.httpStatus,retrievedAt:r.retrievedAt,observation:r.observation,reportDay:r.reportDay,kind:r.kind,role:r.role}));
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
 return {...base,format:'P15_RUN_PUBLIC_SOURCE_QUEUE_1',auditCompletedAt:completedAt,tasks};
}
