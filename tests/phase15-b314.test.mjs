import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
const at='2026-12-30T01:00:00.000Z',audit=[{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:'https://irates.today/cds_series.json'}];
test('saved runner metadata may be reused with public notes and reviewer input, not raw data or new receipts',()=>{
 const original=prepareDailyReviewDraft({audit,completedAt:at});
 const p=structuredClone(original.trackerAudit);p.items.find(x=>x.id==='cdx_ig').checks[0].extra='not-in-output';
 const note={id:'algo_buying',sourceUrl:'https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-31126',checkedAt:at,asOf:null,kind:'전망 추정',outcome:'existing-reference',reason:'prior-edition',origin:'archive-review'};
 const next=prepareDailyReviewDraft({trackerAudit:p,publicNotes:[note]});
 assert.equal(next.draft.items.length,47);assert.equal(next.suppliedDecisions,0);
 assert.equal(next.followups.find(r=>r.id==='algo_buying').action,'review-public-reference');
 assert.equal(next.followups.find(r=>r.id==='cdx_ig').checks[0].availability,'payment-required');
 assert.ok(!JSON.stringify(next).includes('not-in-output'));
 assert.equal(parseIntakeAuditPreview(next,Date.parse(at)).reviewDraft.followups.size,47);
 assert.throws(()=>prepareDailyReviewDraft({audit,trackerAudit:p,completedAt:at}));
 assert.throws(()=>prepareDailyReviewDraft({trackerAudit:{...p,stored:true}}));
 assert.throws(()=>prepareDailyReviewDraft({trackerAudit:p,reviewedAt:'2026-12-31T01:00:00.000Z'}));
});
