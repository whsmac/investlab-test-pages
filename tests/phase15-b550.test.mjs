import test from 'node:test';
import assert from 'node:assert/strict';
import {publicResearchReportDate,publicResearchUrl} from '../src/market/phase15-public-research-notes.mjs';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('retail methodology document is a single checked reference without market observations or payment claim',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[6],url='https://docs.vanda-analytics.com/snowflake/us-equities-daily';
 const prior=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:new Date(Date.parse(knownAt)-1).toISOString()})).history;
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(prior.uniqueReferences,84);assert.equal(h.uniqueReferences,85);assert.equal(h.collectionExecuted,false);
 const refs=h.references.filter(r=>r.sourceUrl===url);assert.equal(refs.length,1);const r=refs[0];
 assert.equal(r.id,'retail_buying');assert.equal(r.asOf,null);assert.equal(publicResearchReportDate(r),null);assert.equal(r.outcome,'no-public-value');assert.equal(r.reason,'summary-only');
 assert.equal(publicResearchUrl('pension_buying',url),null);
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});assert.equal(q.uniqueSourceTasks,75);assert.equal(q.explicitGapCount,14);
 const task=q.tasks.find(r=>r.sourceUrl===url);assert.equal(task.action,'reuse-today-public-evidence-first');assert.equal(task.targets[0].paid,false);
});
