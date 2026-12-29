import test from 'node:test';
import assert from 'node:assert/strict';
import {auditScheduledReview} from '../src/market/phase15-scheduled-audit.mjs';
import {DAILY_REVIEW_LOG} from '../src/market/phase15-daily-review-events.mjs';
import {dailyReviewWorklist,validateDailyRun} from '../src/market/phase15-daily-review.mjs';
import {ACCOUNT_DAY_RECEIPTS} from '../src/market/phase15-account-receipts.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
const ledger=DAILY_REVIEW_LOG.at(-1);
const head='a'.repeat(40);
const input={knownAt:'2026-12-29T23:00:00Z',expectedScheduledFor:'2026-12-29T22:30:00Z',run:{scheduled_for:'2026-12-29T22:30:00Z',started_at:'2026-12-29T22:30:00Z',completed_at:'2026-12-29T22:45:00Z',recorded_status:'completed'},reportedLedgerCompletedAt:ledger.completedAt,reportedHead:head,checkedHead:head};
test('existing 12/30 ledger has 47 rows, supported claims and two distinct supplementary Nasdaq receipts',()=>{
 validateDailyRun(ledger);
 const a=auditScheduledReview(input);
 assert.equal(a.ledger.total,47);
 assert.equal(a.ledger.claimedNewItems,11);
 assert.equal(a.ledger.matchedClaimedItems,11);
 assert.equal(a.ledger.additionalReceiptDocuments,2);
 assert.deepEqual(a.ledger.additionalReceiptDocumentsByItem,{nasdaq:2});
 assert.equal(a.ledger.receiptDocumentsInWindow,13);
 assert.ok(!a.ledger.storedItemsNotInLedger.includes('nasdaq'));
});
test('historical web-review route stays independent of current recurring route',()=>{
 // Synthetic mode transition: active registry currently uses recurring NDX PE.
 const id='nasdaq100_forward_pe';
 assert.equal(dailyReviewWorklist().find(w=>w.id===id).mode,'recurring');
 const r={...CURATED_REPORT_RECEIPTS.find(x=>x.id==='sp500_forward_pe'),id,retrievedOn:'2026-12-30',collectedAt:'2026-12-29T22:31:00.000Z'};
 r.key='phase15_report_'+id+'_primary_20261230_'+r.rowsSha.slice(0,16);
 const l=structuredClone(ledger);
 const row=l.items.find(x=>x.id===id);
 Object.assign(row,{mode:'web-review',route:null,outcome:'new-observation',observedOn:r.last,sourceUrl:r.url,receiptKey:r.key});
 const a=auditScheduledReview(input,{log:[l],curated:[...ACCOUNT_DAY_RECEIPTS,...CURATED_REPORT_RECEIPTS,r]});
 assert.ok(!a.ledger.claimedOutsideRunOrUnverified.includes(id));
 assert.equal(a.ledger.matchedClaimedItems,12);
});
test('a receipt from another current recurring route does not prove an unsupported historical route',()=>{
 const l=structuredClone(ledger),row=l.items.find(x=>x.id==='us2y');
 row.route='historical-unknown-route';
 const a=auditScheduledReview(input,{log:[l]});
 assert.ok(a.ledger.claimedOutsideRunOrUnverified.includes('us2y'));
 assert.equal(a.ledger.matchedClaimedItems,10);
});

import {reviewHbm} from '../scripts/phase15-account-collect.mjs';
test('HBM freshness keeps report day and KST review window distinct; reuse precedes fetch',async()=>{
 const now=new Date('2026-12-29T14:55:00.000Z');
 const body=Buffer.from('<link rel="canonical" href="https://semixclub.com/report/2026-12-29">SEMIX-MR-20261229-01<tr><td>HBM3E Chip</td><td>posted</td><td>No Record</td></tr>');
 const load=retrievedAt=>async url=>({url,body,retrievedAt});
 assert.equal((await reviewHbm({now,load:load('2026-12-29T14:56:00.000Z')})).status,'no-new-quote');
 for(const timestamp of ['2026-12-29T15:00:00.000Z','2026-12-30T00:00:00.000Z','2026-12-28T23:00:00.000Z','2026-12-29T14:56:00Z'])
  assert.equal((await reviewHbm({now,load:load(timestamp)})).status,'retry');
 assert.equal((await reviewHbm({now,reuse:['hbm'],load:async()=>assert.fail('duplicate fetch')})).status,'phase1-reuse');
});
