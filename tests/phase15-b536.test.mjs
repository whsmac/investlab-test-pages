import test from 'node:test';
import assert from 'node:assert/strict';
import {NASDAQ_DEC17_PE_REPORTS} from '../src/market/phase15-nasdaq-dec17-pe-report.mjs';
import {evidenceLines} from '../src/market/phase15-public-evidence.mjs';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('one historical publication adds two different index coordinates, but no dated market observation',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[5];
 const prior=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:new Date(Date.parse(knownAt)-1).toISOString()})).history;
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(prior.uniqueReferences,82);assert.equal(h.uniqueReferences,84);assert.equal(h.collectionExecuted,false);
 const refs=h.references.filter(x=>x.sourceUrl===NASDAQ_DEC17_PE_REPORTS[0].url);
 assert.equal(refs.length,2);assert.deepEqual(NASDAQ_DEC17_PE_REPORTS.map(r=>r.value),[17,16.6]);
 for(const r of NASDAQ_DEC17_PE_REPORTS){
  const entry=refs.find(x=>x.id===r.id);assert.equal(entry.asOf,null);assert.equal(publicResearchReportDate(entry),'2026-12-17');
  assert.ok(evidenceLines(r.id).some(x=>x.url===r.url&&x.detail.includes(r.value+' 배')&&x.detail.includes('기준일 미확인')));
 }
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});
 assert.equal(q.uniqueSourceTasks,74);assert.equal(q.explicitGapCount,14);assert.equal(q.tracked,47);
});
