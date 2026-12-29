import test from 'node:test';
import assert from 'node:assert/strict';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('SK accounting inventory reference stays distinct from product inventory and daily observation',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[10];
 const prior=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:new Date(Date.parse(knownAt)-1).toISOString()})).history;
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(prior.uniqueReferences,97);assert.equal(h.uniqueReferences,98);assert.equal(h.collectionExecuted,false);
 const rows=h.references.filter(r=>r.sourceUrl.includes('d166755d6k.htm'));assert.equal(rows.length,1);
 const r=rows[0];assert.equal(r.id,'inventory');assert.equal(r.asOf,'2026-09-30');assert.equal(r.kind,'보고');assert.equal(r.outcome,'different-definition');assert.equal(r.reason,'wrong-metric');assert.equal(publicResearchReportDate(r),'2026-11-16');
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});assert.equal(q.uniqueSourceTasks,85);assert.equal(q.explicitGapCount,14);assert.equal(q.tracked,47);
});
