import test from 'node:test';import assert from 'node:assert/strict';
import {sampleComparisonInput} from '../src/analysis/local-comparison.mjs';
import {evaluateLocalBundle} from '../src/analysis/local-factorial-review.mjs';
test('fixed local review counts all planned dates and compares equal samples',()=>{const s=sampleComparisonInput();const b={format:'INVESTLAB_LOCAL_RESEARCH_BUNDLE_V1',regime:'pre_break',...s};const r=evaluateLocalBundle(b,{consent:true,startDate:'2021-06-01'});assert.ok(r.planned>0);assert.equal(Object.values(r.reasons).reduce((a,b)=>a+b,0),r.planned);assert.ok(r.metrics.every(m=>m.n===r.paired));assert.equal(r.modelEligible,false);assert.throws(()=>evaluateLocalBundle(b));assert.throws(()=>evaluateLocalBundle(b,{consent:true,startDate:'2009-01-01'}));});
