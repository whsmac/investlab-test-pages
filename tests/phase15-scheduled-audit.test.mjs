import test from 'node:test';
import assert from 'node:assert/strict';
import {auditScheduledReview} from '../src/market/phase15-scheduled-audit.mjs';
import {prepareDailyRun,dailyReviewWorklist} from '../src/market/phase15-daily-review.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
const scheduled='2026-12-28T07:30:00+09:00',start='2026-12-27T22:30:05Z',end='2026-12-27T22:45:00Z',now='2026-12-27T23:00:00Z',at='2026-12-27T22:43:00Z';
const head='a'.repeat(40),task={scheduled_for:scheduled,started_at:start,completed_at:end,recorded_status:'completed'};
const input={expectedScheduledFor:scheduled,knownAt:now,run:task,reportedLedgerCompletedAt:at,reportedHead:head,checkedHead:head};
const receipt=(variant,when='2026-12-27T22:35:00Z')=>{
 const r=RECURRING_RECEIPTS.find(r=>r.id==='ppi_core'&&r.variant===variant);
 return {...r,rowsSha:variant==='SA'?'a'.repeat(64):'b'.repeat(64),key:'phase15_rec_ppi_core_'+variant+'_20261228_'+(variant==='SA'?'a':'b').repeat(16),collectedAt:when,retrievedOn:'2026-12-28',releaseId:'2026-12-28',publishedOn:'2026-12-28',first:'2026-11',last:'2026-11'};
};
// All non-offline outcomes here are synthetic test inputs, not observed facts.
function ledger(r=null){
 const items=dailyReviewWorklist().map(w=>({id:w.id,outcome:w.id==='vix'?'rights-hold':w.mode==='offline'?'offline-only':'not-due',observedOn:null,sourceUrl:w.mode==='offline'?null:'https://example.invalid/fixture',receiptKey:null}));
 if(r)Object.assign(items.find(e=>e.id===r.id),{outcome:'new-observation',observedOn:r.last,sourceUrl:r.url,receiptKey:r.key});
 return prepareDailyRun({checkedOn:'2026-12-28',completedAt:at,items},{manifest:r?[r]:[]});
}
const fixture=(r=[],l=ledger())=>({log:[l],oneTime:[],recurring:[...RECURRING_RECEIPTS,...r],curated:[],events:[]});
test('pre-run, missing and in-progress scheduler never count old manual evidence',()=>{
 assert.equal(auditScheduledReview({...input,knownAt:'2026-12-27T15:20:00Z',run:null}).schedulerStatus,'waiting');
 assert.equal(auditScheduledReview({...input,run:null}).schedulerStatus,'run-missing');
 assert.equal(auditScheduledReview({...input,run:{...task,recorded_status:'in_progress',completed_at:null}}).evidenceStatus,'in-progress');
 const early=auditScheduledReview({...input,run:{...task,started_at:'2026-12-27T22:29:59Z'}},fixture());
 assert.equal(early.earlySchedulerStart,true);assert.equal(early.evidenceStatus,'attention');assert.ok(early.auditIssues.includes('scheduler-start-before-gate'));
});
test('completed task alone not execution evidence; exact result ledger and inspected commit required',()=>{
 assert.equal(auditScheduledReview({...input,reportedLedgerCompletedAt:null},fixture()).evidenceStatus,'result-reference-required');
 assert.equal(auditScheduledReview({...input,checkedHead:'b'.repeat(40)},fixture()).evidenceStatus,'result-reference-required');
 assert.equal(auditScheduledReview({...input,reportedLedgerCompletedAt:'2026-12-27T22:25:00Z'},fixture()).evidenceStatus,'ledger-outside-run');
 assert.equal(auditScheduledReview(input,{...fixture(),log:[]}).evidenceStatus,'ledger-reference-unverified');
});
test('same-day pre-run receipt cannot count as receipt collected during run',()=>{
 const r=receipt('NSA','2026-12-27T22:00:00Z'),a=auditScheduledReview(input,fixture([r],ledger(r)));
 assert.equal(a.ledger.claimedNewItems,1);assert.equal(a.ledger.matchedClaimedItems,0);
 assert.deepEqual(a.ledger.claimedOutsideRunOrUnverified,['ppi_core']);assert.equal(a.evidenceStatus,'attention');
});
test('completed all-online non-collection day can match without claiming new data',()=>{
 const a=auditScheduledReview(input,fixture());
 assert.equal(a.evidenceStatus,'metadata-consistent');assert.equal(a.ledger.checked,47);assert.equal(a.ledger.offline,0);
 assert.equal(a.ledger.receiptDocumentsInWindow,0);assert.equal(a.ledger.matchedClaimedItems,0);
 assert.match(a.scope,/not live DB/);
});
test('receipt in run not reported in ledger flagged; both variants counted as distinct documents but one item',()=>{
 const r=receipt('NSA'),s=receipt('SA');
 let a=auditScheduledReview(input,fixture([r,s]));
 assert.deepEqual(a.ledger.storedItemsNotInLedger,['ppi_core']);assert.equal(a.evidenceStatus,'attention');
 a=auditScheduledReview(input,fixture([r,s],ledger(r)));
 assert.equal(a.ledger.receiptDocumentsInWindow,2);assert.equal(a.ledger.receiptItemsInWindow,1);assert.equal(a.ledger.matchedClaimedItems,1);
});
test('one confirmed publication cannot be complete with partial variant coverage',()=>{
 const r=receipt('NSA');
 const c={group:'ppi',cycle:'2026-12-28',observation:'2026-11',basis:'publication',confirmed:true,confirmedAt:'2026-12-27T22:31:00Z',sourceUrl:r.url};
 const a=auditScheduledReview({...input,candidates:[c]},fixture([r],ledger(r)));
 assert.equal(a.confirmedGroupsReviewed,1);assert.equal(a.pendingLanes.length,3);assert.equal(a.evidenceStatus,'attention');
 assert.ok(!a.pendingLanes.some(l=>l.id==='ppi_core'&&l.variant==='NSA'));
});
test('failed task remains flagged even if matching ledger exists; credentials/raw text not emitted',()=>{
 const a=auditScheduledReview({...input,run:{...task,recorded_status:'failed',id:'private-id',error:'secret'}},fixture());
 assert.equal(a.evidenceStatus,'attention');assert.ok(a.auditIssues.includes('scheduler-not-completed'));assert.ok(!JSON.stringify(a).includes('private-id'));assert.ok(!JSON.stringify(a).includes('secret'));
});

test('early scheduler start before 07:30 does not turn pre-gate manual receipts into scheduled storage',()=>{
 const earlyStart='2026-12-27T22:21:00Z',preGate='2026-12-27T22:25:00Z';
 const waiting=auditScheduledReview({...input,knownAt:preGate,run:{...task,started_at:earlyStart,completed_at:null,recorded_status:'in_progress'}});
 assert.equal(waiting.evidenceStatus,'waiting-for-time-gate');assert.equal(waiting.ledger,null);
 const done=auditScheduledReview({...input,knownAt:preGate,run:{...task,started_at:earlyStart,completed_at:preGate}});
 assert.equal(done.evidenceStatus,'completed-before-time-gate');assert.equal(done.ledger,null);
 const r=receipt('NSA',preGate);
 const a=auditScheduledReview({...input,run:{...task,started_at:earlyStart}},fixture([r],ledger(r)));
 assert.equal(a.evidenceWindowStart,'2026-12-27T22:30:00.000Z');assert.equal(a.ledger.matchedClaimedItems,0);assert.ok(a.auditIssues.includes('scheduler-start-before-gate'));assert.deepEqual(a.ledger.claimedOutsideRunOrUnverified,['ppi_core']);
});
