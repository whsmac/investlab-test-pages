import test from 'node:test';
import assert from 'node:assert/strict';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {prepareGapDisposition} from '../src/market/phase15-gap-disposition.mjs';
test('Schwab report is excluded as S&P 500 forecast, not Nasdaq-100 CY2027 margin',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[17];
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(h.uniqueReferences,108);
 const r=h.references.find(r=>r.sourceUrl.includes('year-ahead-can-stocks-rise-if-tech-and-earnings-growth-slow'));
 assert.deepEqual([r.id,r.asOf,r.outcome,r.reason,publicResearchReportDate(r)],['nasdaq100_growth_margin',null,'different-definition','wrong-metric','2026-12-21']);
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});assert.equal(q.uniqueSourceTasks,93);
 const g=prepareGapDisposition({knownAt,publicHistory:h});assert.equal(g.explicitGapCount,14);assert.equal(g.confirmedUnavailableCount,0);assert.equal(g.sourceOnlyConstraints,10);
});
