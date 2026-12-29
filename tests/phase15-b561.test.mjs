import test from 'node:test';
import assert from 'node:assert/strict';
import {publicResearchReportDate,publicResearchUrl} from '../src/market/phase15-public-research-notes.mjs';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('historical contract price and inventory references remain separate from daily market observations',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[7];
 const prior=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:new Date(Date.parse(knownAt)-1).toISOString()})).history;
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(prior.uniqueReferences,85);assert.equal(h.uniqueReferences,88);assert.equal(h.collectionExecuted,false);
 const url='https://biz.chosun.com/en/en-it/2026/12/01/VIDL5QWOSRBLJI2ZURELB5DEDU/',inv='https://iandeeptech.com/en/memory-inventory-price-indicators/';
 const rows=h.references.filter(r=>r.sourceUrl===url);
 assert.equal(rows.length,2);assert.deepEqual(rows.map(r=>r.id).sort(),['dram_price','nand_price']);
 for(const r of rows){assert.equal(r.asOf,'2026-11-30');assert.equal(publicResearchReportDate(r),'2026-12-01');assert.equal(r.outcome,'public-reference');}
 const ref=h.references.find(r=>r.sourceUrl===inv);
 assert.equal(ref.asOf,null);assert.equal(ref.reason,'wrong-period');assert.equal(publicResearchReportDate(ref),'2026-12-16');
 assert.equal(publicResearchUrl('hbm_price',url),null);
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});
 assert.equal(q.uniqueSourceTasks,77);assert.equal(q.explicitGapCount,14);
 assert.equal(q.tasks.find(x=>x.sourceUrl===url).targets.length,2);
});
