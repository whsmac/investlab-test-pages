import test from 'node:test';
import assert from 'node:assert/strict';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('Samsung DS accounting inventory reference stays distinct from product inventory and daily observation',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[11];
 const prior=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:new Date(Date.parse(knownAt)-1).toISOString()})).history;
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(prior.uniqueReferences,98);assert.equal(h.uniqueReferences,99);assert.equal(h.collectionExecuted,false);
 const rows=h.references.filter(r=>r.sourceUrl.includes('2026_3Q_Interim_Report.pdf'));assert.equal(rows.length,1);
 const r=rows[0];assert.equal(r.id,'inventory');assert.equal(r.asOf,'2026-09-30');assert.equal(r.kind,'보고');assert.equal(r.outcome,'different-definition');assert.equal(r.reason,'wrong-metric');assert.equal(publicResearchReportDate(r),'2026-11-30');
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});assert.equal(q.uniqueSourceTasks,86);assert.equal(q.explicitGapCount,14);assert.equal(q.tracked,47);
});
