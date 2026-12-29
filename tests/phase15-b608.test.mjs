import test from 'node:test';
import assert from 'node:assert/strict';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {HBM_SK_Q2_CALL,publicResearchReportDate,preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {prepareGapDisposition} from '../src/market/phase15-gap-disposition.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('supplier individual contract nondisclosure is a source-only restriction, not universal or paid',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[15];
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(h.uniqueReferences,105);
 const n=h.references.find(r=>r.sourceUrl===HBM_SK_Q2_CALL);
 assert.equal(publicResearchReportDate(n),'2026-07-29');assert.equal(n.asOf,null);assert.equal(n.kind,'보고');
 const p=prepareGapDisposition({knownAt,publicHistory:h});
 const row=p.items.find(r=>r.id==='hbm_price');
 assert.equal(row.classification,'free-exact-unconfirmed');
 const c=row.sourceConstraints.find(r=>r.condition==='supplier-nondisclosure');
 assert.equal(c.sourceUrl,HBM_SK_Q2_CALL);assert.equal(c.purchase,false);assert.equal(c.scope,'source-only');assert.equal(c.evidence[0].asOf,null);
 assert.equal(p.confirmedUnavailableCount,0);assert.equal(p.sourceOnlyConstraints,10);
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});
 assert.equal(q.uniqueSourceTasks,91);assert.equal(q.tasks.find(t=>t.sourceUrl===HBM_SK_Q2_CALL).action,'reuse-today-public-evidence-first');
});
test('nondisclosure classification cannot be asserted for unrelated source or invented date',()=>{
 const knownAt=PUBLIC_RESEARCH_BASELINES[15].knownAt;
 const row={id:'hbm_price',sourceUrl:HBM_SK_Q2_CALL,asOf:null,kind:'보고',outcome:'no-public-value',reason:'contract-nondisclosure',origin:'public-check',checkedAt:knownAt};
 assert.doesNotThrow(()=>preparePublicResearchNotes({completedAt:knownAt,items:[row]}));
 for(const change of [{sourceUrl:'https://memoryindex.io/hbm-price'},{asOf:'2026-07-29'},{kind:'추정'}])
  assert.throws(()=>preparePublicResearchNotes({completedAt:knownAt,items:[{...row,...change}]}));
});
