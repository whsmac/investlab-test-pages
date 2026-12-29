import test from 'node:test';
import assert from 'node:assert/strict';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {prepareGapDisposition} from '../src/market/phase15-gap-disposition.mjs';
const url='https://www.openreport.kr/openReportDisk/issue/2026/12/14/6733c6ca6c6f60fe966ebaf6ab6d44409fe06a73.pdf#page=12';
test('NDX chart reference is not converted to an exact quote or CY2027 net profit margin',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[16];
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(h.uniqueReferences,107);
 assert.deepEqual(h.references.filter(r=>r.sourceUrl===url).map(r=>[r.id,r.asOf,r.outcome,publicResearchReportDate(r)]),[
 ['nasdaq100_forward_pe',null,'public-reference','2026-12-14'],['nasdaq100_growth_margin',null,'no-public-value','2026-12-14']]);
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});assert.equal(q.uniqueSourceTasks,92);
 assert.equal(q.tasks.find(t=>t.sourceUrl===url).targets.length,2);
 const p=prepareGapDisposition({knownAt,publicHistory:h});assert.equal(p.confirmedUnavailableCount,0);assert.equal(p.explicitGapCount,14);assert.equal(p.sourceOnlyConstraints,10);
});
