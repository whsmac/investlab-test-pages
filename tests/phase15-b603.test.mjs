import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {prepareGapDisposition} from '../src/market/phase15-gap-disposition.mjs';
test('new CDX report reference and wrong HY definition share a single public task, not an observation',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[14];
 const ref=JSON.parse(await readFile(new URL('../docs/phase15-b603-cdx-weekly-reference-20261230.json',import.meta.url)));
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(h.uniqueReferences,103);
 const rows=h.references.filter(r=>r.sourceUrl===ref.sourceUrl);
 assert.deepEqual(rows.map(r=>[r.id,r.asOf,r.outcome,publicResearchReportDate(r)]),[
 ['cdx_ig',null,'public-reference','2026-12-14'],['cdx_hy',null,'different-definition','2026-12-14']]);
 assert.equal(ref.rows[0].value,60.9);assert.equal(ref.rows[0].series,null);assert.equal(ref.rows[0].periodEndContextKind,'추정');
 assert.equal(ref.rows[1].value,undefined);
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});
 assert.equal(q.uniqueSourceTasks,89);assert.equal(q.tasks.filter(t=>t.sourceUrl===ref.sourceUrl).length,1);
 assert.equal(q.tasks.find(t=>t.sourceUrl===ref.sourceUrl).targets.length,2);
 assert.equal(q.tasks.find(t=>t.sourceUrl===ref.sourceUrl).action,'reuse-today-public-evidence-first');
 const p=prepareGapDisposition({knownAt,publicHistory:h});
 assert.equal(p.explicitGapCount,14);assert.equal(p.confirmedUnavailableCount,0);assert.equal(h.collectionExecuted,false);
});
