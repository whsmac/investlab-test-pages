import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildReviewHandoff,buildOperationalPrep} from '../tools/phase15-hansuk-handoff.mjs';
const read=f=>JSON.parse(readFileSync(new URL('../docs/'+f,import.meta.url),'utf8'));
test('B304 explicit offline operational prep preserves formal baseline, lists decisions, and never claims execution',()=>{
 const h=buildReviewHandoff(read('phase15-b192-live-acceptance-20261229.json'),read('phase15-b285-evidence-overlay-20261229.json'));
 const p=buildOperationalPrep(h);
 assert.equal(p.handoff.baseline.slots,354);assert.equal(p.handoff.baseline.indicators,47);
 assert.deepEqual(p.handoff.baseline.counts,{pass:75,fail:26,blocked:253});
 assert.equal(p.executed,false);assert.equal(p.handoff.actualSha,null);assert.ok(p.checks.every(c=>c.needsDecision));
 assert.equal(p.checks.find(c=>c.id==='scheduled-run').result,null);
 assert.equal(p.checks.find(c=>c.id==='server-replacement').ready,false);
 assert.throws(()=>buildOperationalPrep({...h,realExecution:true}));
});
