import test from 'node:test';
import assert from 'node:assert/strict';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('new SOX/SPX source references only; existing NDX page is not duplicated',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[9];
 const prior=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:new Date(Date.parse(knownAt)-1).toISOString()})).history;
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(prior.uniqueReferences,93);assert.equal(h.uniqueReferences,97);assert.equal(h.collectionExecuted,false);
 const sources=h.references.filter(r=>/xxquant|121826.pdf|pnc.com|chartinmotion.com\/markets\/sp-500-pe/.test(r.sourceUrl));
 assert.equal(sources.length,4);const sox=sources.find(r=>r.id==='sox_forward_pe'),fact=sources.find(r=>r.sourceUrl.includes('121826')),chart=sources.find(r=>r.sourceUrl.includes('chartinmotion'));
 assert.equal(sox.asOf,'2026-11-27');assert.equal(publicResearchReportDate(sox),'2026-11-30');
 assert.equal(fact.asOf,null);assert.equal(publicResearchReportDate(fact),'2026-12-18');
 assert.equal(chart.outcome,'no-public-value');assert.equal(chart.reason,'same-series-missing');
 assert.deepEqual(h.references.filter(r=>r.sourceUrl.includes('chartinmotion.com/markets/nasdaq-100-pe/')),prior.references.filter(r=>r.sourceUrl.includes('chartinmotion.com/markets/nasdaq-100-pe/')));
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});assert.equal(q.uniqueSourceTasks,84);assert.equal(q.explicitGapCount,14);
});
