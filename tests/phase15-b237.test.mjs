import test from 'node:test';
import assert from 'node:assert/strict';
import {trackerDefinitionFollowups} from '../src/market/phase15-tracker-followup.mjs';
import {dailyReviewWorklist,prepareDailyRun} from '../src/market/phase15-daily-review.mjs';
import {auditScheduledReview} from '../src/market/phase15-scheduled-audit.mjs';
const items=dailyReviewWorklist().map(w=>({id:w.id,outcome:w.mode==='offline'?'offline-only':'not-due',observedOn:null,sourceUrl:w.mode==='offline'?null:'https://example.invalid/fixture',receiptKey:null}));
test('B237 alternative tracker definitions are sidecar of existing 47, not an extra indicator or proof',()=>{
 assert.equal(items.length,47);const f=trackerDefinitionFollowups(items);
 assert.deepEqual(f.map(x=>x.id).sort(),['dram_price','institutional_buying','margin_debt','nand_price','pension_buying','retail_buying']);
 assert.ok(f.every(x=>x.status==='tracker-definition-unverified'&&x.existingOutcome==='not-due'));
 assert.equal(f.find(x=>x.id==='margin_debt').referenceMonth,'2026-11');
 assert.equal(f.find(x=>x.id==='margin_debt').route,'finra');
});
test('B237 fresh scheduled ledger can be route-complete without tracker parity; no real execution claimed',()=>{
 const checkedOn='2026-12-30',completedAt='2026-12-29T22:40:00Z',head='a'.repeat(40);
 const l=prepareDailyRun({checkedOn,completedAt,items});
 const a=auditScheduledReview({knownAt:'2026-12-29T22:50:00Z',expectedScheduledFor:'2026-12-30T07:30:00+09:00',run:{scheduled_for:'2026-12-30T07:30:00+09:00',started_at:'2026-12-29T22:30:00Z',completed_at:'2026-12-29T22:45:00Z',recorded_status:'completed'},reportedLedgerCompletedAt:completedAt,reportedHead:head,checkedHead:head},{log:[l],oneTime:[],recurring:[],curated:[],events:[]});
 assert.equal(a.ledger.total,47);assert.equal(a.ledger.checked,47);assert.equal(a.evidenceStatus,'attention');
 assert.ok(a.auditIssues.includes('tracker-alternative-definition-review'));assert.equal(a.trackerFollowups.length,6);
 assert.equal(a.sourceGaps.items.length,14);assert.equal(a.sourceGaps.sections.length,1);assert.equal(a.sourceGaps.formalOutcome,null);
 assert.equal(a.sourceGaps.items.find(x=>x.id==='cdx_ig').runOutcome,'not-due');
});
