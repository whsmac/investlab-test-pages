import test from 'node:test';
import assert from 'node:assert/strict';
import {publicResearchReportDate,publicResearchUrl} from '../src/market/phase15-public-research-notes.mjs';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('five dated multiple references from three sources remain separate from actual tracker observations',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[8];
 const prior=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:new Date(Date.parse(knownAt)-1).toISOString()})).history;
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(prior.uniqueReferences,88);assert.equal(h.uniqueReferences,93);assert.equal(h.collectionExecuted,false);
 const nasdaq='https://www.nasdaq.com/articles/global-indexes/beyond-the-headlines-of-20-percent-drawdown',siblis='https://siblisresearch.com/data/nasdaq-100-pe-ratio/',boyce='https://www.boycewealth.com/thought-leadership/the-nasdaq-100-s-p-e-fell-to-17-3x-charts-and-chat-nov-29-2026';
 const rows=h.references.filter(r=>[nasdaq,siblis,boyce].includes(r.sourceUrl));assert.equal(rows.length,5);
 for(const r of rows){assert.equal(r.kind,'보고/추정');assert.equal(r.outcome,'public-reference');assert.ok(r.id.endsWith('forward_pe'));}
 assert.equal(publicResearchReportDate(rows.find(r=>r.sourceUrl===nasdaq)),'2026-11-26');
 assert.equal(publicResearchReportDate(rows.find(r=>r.sourceUrl===siblis)),null);
 assert.equal(publicResearchUrl('nasdaq100_growth_margin',nasdaq),null);
 const b=rows.filter(r=>r.sourceUrl===boyce);assert.equal(b.length,3);assert.equal(b.filter(r=>r.asOf==='2026-11').length,2);
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});assert.equal(q.uniqueSourceTasks,80);assert.equal(q.explicitGapCount,14);
 assert.equal(q.tasks.find(t=>t.sourceUrl===boyce).targets.length,2);
});
