import test from 'node:test';
import assert from 'node:assert/strict';
import {linkReversalContext} from '../src/analysis/phase2-reversal-context.mjs';
test('calendar context never imputes missing closes or promotes a retrospective explanation',()=>{
 const day=i=>'2025-01-0'+i;
 const cases=[{date:day(3),baseDate:day(2),turn:{date:day(5)},end:day(7),outcome:'temporary'}];
 const a=Array.from({length:8},(_,i)=>({id:i+1,anchor:{date:day(i+1),kind:'retrospective-event-candidate'}}));
 const [r]=linkReversalContext(cases,a,[{date:day(3),close:90},{date:day(5),close:null}]);
 assert.deepEqual(r.references.map(x=>x.phase),['base','hit','before-turn','turn','after-turn','end']);
 assert.deepEqual(r.references.filter(x=>x.observed).map(x=>x.id),[3]);
 assert.equal(r.causality,null);assert.equal(r.modelEligible,false);
 assert.ok(r.references.every(x=>x.timing==='retrospective-undated'));
});
