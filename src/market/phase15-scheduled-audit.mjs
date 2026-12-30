import {trackerSourceGap} from './phase15-tracker-source-gap-register.mjs';
import {trackerDefinitionFollowups} from './phase15-tracker-followup.mjs';
import {ACCOUNT_DAY_RECEIPTS,validAccountReceipt} from './phase15-account-receipts.mjs';
import {YAHOO_RECEIPTS,validYahooReceipt} from './phase15-yahoo-receipts.mjs';
import {TRACKER_FACT_RECEIPTS} from './phase15-tracker-fact-receipts.mjs';
// Read-only audit of caller-verified scheduling metadata and committed receipt/ledger
// metadata. It neither contacts the scheduler/DB nor proves who performed a write.
import {validateDailyRun,DAILY_OUTCOMES,dailyRunUnattempted} from './phase15-daily-review.mjs';
import {DAILY_REVIEW_LOG} from './phase15-daily-review-events.mjs';
import {OFFICIAL_GAP_KEYS} from './phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from './phase15-recurring-receipts.mjs';
import {CURATED_REPORT_RECEIPTS} from './phase15-curated-report-receipts.mjs';
import {RECURRING_EVENTS} from './phase15-recurring-events.mjs';
import {verifiedRecurringReceipts} from './phase15-recurring-status.mjs';
import {collectionPlan} from './phase15-recurring-policy.mjs';
import {recurringCheckpoint,planConfirmedReleases} from './phase15-recurring-checkpoint.mjs';
import {validDay} from './phase15-model.mjs';
const check=(x)=>{if(!x)throw Error('예약 실행 검증 메타데이터 오류');};
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function time(s){
 check(typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(s)&&validDay(s.slice(0,10))&&+s.slice(11,13)<24&&+s.slice(14,16)<60&&+s.slice(17,19)<60&&Number.isFinite(Date.parse(s)));
 return Date.parse(s);
}
const kst=ms=>new Date(ms+9*3600000).toISOString().slice(0,10);
const canonical=s=>new Date(time(s)).toISOString();
const within=(s,start,end)=>{try{const t=time(s);return t>=start&&t<=end;}catch{return false;}};
const usableTrackerFact=r=>r?.trackerFact===true&&r.curatedReport===true&&r.recurring===false&&r.count===1&&validDay(r.last)&&r.first===r.last&&hex(r.rowsSha)&&validDay(r.retrievedOn)&&r.key==='phase15_tracker_fact_'+r.id+'_'+r.retrievedOn.replaceAll('-','')+'_'+r.rowsSha.slice(0,16)&&kst(time(r.collectedAt))===r.retrievedOn;
const usableCurated=r=>r?.curatedReport===true&&r.recurring===false&&r.variant==='primary'&&hex(r.sha)&&hex(r.rowsSha)&&Number.isInteger(r.count)&&r.count>0&&Number.isInteger(r.missing)&&r.missing>=0&&r.missing<=r.count&&validDay(r.retrievedOn)&&r.key==='phase15_report_'+r.id+'_primary_'+r.retrievedOn.replaceAll('-','')+'_'+r.rowsSha.slice(0,16)&&kst(time(r.collectedAt))===r.retrievedOn;
export function auditScheduledReview({knownAt,expectedScheduledFor,run=null,reportedLedgerCompletedAt=null,reportedHead=null,checkedHead=null,candidates=[]}={},{
 log=DAILY_REVIEW_LOG,oneTime=OFFICIAL_GAP_KEYS,recurring=RECURRING_RECEIPTS,curated=[...YAHOO_RECEIPTS,...ACCOUNT_DAY_RECEIPTS,...CURATED_REPORT_RECEIPTS,...TRACKER_FACT_RECEIPTS],events=RECURRING_EVENTS
}={}){
 const now=time(knownAt),scheduled=time(expectedScheduledFor);
 const result={scope:'scheduler and committed metadata only; not live DB, write attribution or tracker acceptance',scheduledFor:new Date(scheduled).toISOString()};
 if(run===null)return {...result,schedulerStatus:now<scheduled?'waiting':'run-missing',evidenceStatus:'not-verified',ledger:null};
 check(time(run.scheduled_for)===scheduled&&['in_progress','completed','failed','no_update'].includes(run.recorded_status));
 const observedStart=time(run.started_at);check(observedStart<=now);
 // Scheduler may report an early start/preparation. Never attribute pre-gate
 // facts to the scheduled execution; retain the discrepancy as audit evidence.
 const earlyStart=observedStart<scheduled,start=Math.max(observedStart,scheduled);
 result.schedulerStatus=run.recorded_status;result.startedAt=canonical(run.started_at);result.earlySchedulerStart=earlyStart;result.evidenceWindowStart=new Date(start).toISOString();
 if(run.recorded_status==='in_progress'){check(run.completed_at==null);return {...result,evidenceStatus:now<scheduled?'waiting-for-time-gate':'in-progress',ledger:null};}
 const end=time(run.completed_at);check(end>=observedStart&&end<=now);
 if(end<scheduled)return {...result,completedAt:canonical(run.completed_at),evidenceStatus:'completed-before-time-gate',ledger:null};
 result.completedAt=canonical(run.completed_at);
 // Do not automatically assign a same-day manual ledger or even a temporally
 // overlapping ledger. Require exact ledger time and inspected commit from result.
 if(!reportedLedgerCompletedAt||!sha(reportedHead)||reportedHead!==checkedHead)return {...result,evidenceStatus:'result-reference-required',ledger:null};
 const ledgerTime=time(reportedLedgerCompletedAt);
 if(ledgerTime<start||ledgerTime>end)return {...result,evidenceStatus:'ledger-outside-run',ledger:null};
 const matches=log.filter(r=>r.completedAt===canonical(reportedLedgerCompletedAt)||r.completedAt===reportedLedgerCompletedAt);
 if(matches.length!==1)return {...result,evidenceStatus:'ledger-reference-unverified',ledger:null};
 const ledger=matches[0],manifest=[...oneTime,...recurring,...curated];
 validateDailyRun(ledger,{manifest});
 check(ledger.schemaVersion===2&&kst(ledgerTime)===ledger.checkedOn);
 const counts=Object.fromEntries(Object.keys(DAILY_OUTCOMES).map(o=>[o,0]));
 for(const e of ledger.items)counts[e.outcome]++;
 // Use the actual V2 run's frozen route snapshot, not today's worklist.
 // A historical web-review receipt does not cease to be evidence when a
 // route is later promoted. Unknown historical recurring routes are not
 // reinterpreted using the current provider's series contract.
 const receiptWindow=ledger.items.flatMap(w=>w.mode==='recurring'&&collectionPlan(w.id).route===w.route?
  verifiedRecurringReceipts(w.id,{knownAt:canonical(reportedLedgerCompletedAt),receipts:recurring}):
  w.mode==='web-review'?curated.filter(r=>r.id===w.id&&(usableCurated(r)||usableTrackerFact(r)||validYahooReceipt(r)||validAccountReceipt(r))):[]).filter(r=>within(r.collectedAt,start,ledgerTime));
 const receiptKeys=new Set(receiptWindow.map(r=>r.key)),claimed=ledger.items.filter(e=>e.outcome==='new-observation');
 const beforeOrInvalid=claimed.filter(e=>!receiptKeys.has(e.receiptKey)).map(e=>e.id);
 const undocumented=[...new Set(receiptWindow.filter(r=>!claimed.some(e=>e.id===r.id)).map(r=>r.id))];
 // One representative receipt per indicator is deliberate. Count additional
 // same-indicator documents explicitly without pretending they were each
 // named in the 47-row ledger or treating them as missing indicators.
 const claimedKeys=new Set(claimed.map(e=>e.receiptKey));
 const coveredIds=new Set(claimed.filter(e=>receiptKeys.has(e.receiptKey)).map(e=>e.id));
 const extraDocuments=new Map(receiptWindow.filter(r=>coveredIds.has(r.id)&&!claimedKeys.has(r.key)).map(r=>[r.key,r.id]));
 const extraCounts=Object.fromEntries([...new Set(extraDocuments.values())].map(id=>[id,[...extraDocuments.values()].filter(x=>x===id).length]));
 const checkpoint=recurringCheckpoint({knownAt:canonical(reportedLedgerCompletedAt),receipts:recurring,oneTimeReceipts:oneTime,events});
 // Candidates must be actually confirmed during this run (not calendar hints).
 check(Array.isArray(candidates)&&candidates.every(c=>within(c.confirmedAt,start,ledgerTime)));
 const plan=planConfirmedReleases(checkpoint,candidates);
 const pendingLanes=plan.flatMap(p=>p.lanes.filter(l=>l.action!=='already-evidenced').map(l=>({group:p.group,cycle:p.cycle,...l})));
 const checked=ledger.items.length-counts['offline-only']-counts['not-checked'];
 const auditIssues=[];
 // A current run's alternative source can be complete yet its tracker definition remains unverified.
 const trackerFollowups=ledger.checkedOn>='2026-12-30'?trackerDefinitionFollowups(ledger.items):[];
 // Separate archived source limitations from this run's actual dispositions.
 // Do not count section inventory as an extra indicator or change audit criteria.
 const sourceGaps=ledger.checkedOn>='2026-12-30'?{reviewBaselineOn:'2026-12-30',items:ledger.items.map(e=>{const gap=trackerSourceGap(e.id);return gap?{...gap,runOutcome:e.outcome}:null;}).filter(Boolean),sections:[trackerSourceGap('inventory')],stored:false,formalOutcome:null}:null;
 if(trackerFollowups.length)auditIssues.push('tracker-alternative-definition-review');
 if(earlyStart)auditIssues.push('scheduler-start-before-gate');
 if(beforeOrInvalid.length)auditIssues.push('claimed-storage-outside-run-or-unverified');
 if(undocumented.length)auditIssues.push('stored-items-not-matched-in-ledger');
 if(pendingLanes.length)auditIssues.push('confirmed-release-lanes-need-review');
 if(counts['not-checked'])auditIssues.push('online-items-not-checked');
 if(counts.failed)auditIssues.push('collection-failures');
 // New runs report held sources as incomplete rather than hiding them under a
 // metadata-consistent aggregate. Historical run classifications stay fixed.
 if(ledger.checkedOn>='2026-12-30'&&counts['rights-hold'])auditIssues.push('rights-conditions-unresolved');
 if(ledger.checkedOn>='2026-12-30'&&counts['definition-hold'])auditIssues.push('definitions-unresolved');
 if(run.recorded_status!=='completed')auditIssues.push('scheduler-not-completed');
 return {...result,checkedHead,evidenceStatus:auditIssues.length?'attention':'metadata-consistent',ledger:{checkedOn:ledger.checkedOn,completedAt:ledger.completedAt,
  total:ledger.items.length,checked,offline:counts['offline-only'],counts,...dailyRunUnattempted(ledger.items),receiptDocumentsInWindow:receiptKeys.size,receiptItemsInWindow:new Set(receiptWindow.map(r=>r.id)).size,
  claimedNewItems:claimed.length,matchedClaimedItems:claimed.length-beforeOrInvalid.length,claimedOutsideRunOrUnverified:beforeOrInvalid,storedItemsNotInLedger:undocumented,additionalReceiptDocuments:extraDocuments.size,additionalReceiptDocumentsByItem:extraCounts},
  confirmedGroupsReviewed:plan.length,pendingLanes,...(trackerFollowups.length?{trackerFollowups}:{}),...(sourceGaps?{sourceGaps}:{}),auditIssues};
}
