import test from 'node:test';import assert from 'node:assert/strict';
import {readTransitionEvidence,reviewTransitionEvidence,POLICY_EVIDENCE_KINDS} from '../src/analysis/phase2-policy-transition-evidence.mjs';
const event={id:'e',publishedAt:'2020-01-10T19:00:00Z'};
const opts={consent:true,asOf:'2020-01-15T00:00:00Z'};
const rec=(id,extra={})=>({id,eventId:'e',category:'statement',publishedAt:'2020-01-10T09:00:00Z',availableAt:'2020-01-10T10:00:00Z',firstAvailableVerified:true,source:'local fixture',evidenceRef:'fixture-'+id,assessment:'supports',...extra});
const packet=records=>({format:'INVESTLAB_POLICY_TRANSITION_EVIDENCE_LOCAL_V1',records});
test('exact pre-publication cutoff, category disagreement and declared lead time; future rows do not change result',()=>{
 const r=[rec('a'),rec('b',{assessment:'counter'}),rec('c',{category:'minutes',availableAt:'2020-01-10T19:00:00Z'}),rec('d',{category:'credit',firstAvailableVerified:false}),rec('e',{category:'employment',availableAt:null})];
 const v=reviewTransitionEvidence(packet(r),event,opts);assert.equal(v.categories.length,POLICY_EVIDENCE_KINDS.length);assert.equal(v.categories[0].status,'conflicting');assert.equal(v.categories[0].eligible[0].leadHours,9);assert.equal(v.categories[1].status,'unavailable');assert.equal(v.categories[1].eligible.length,0);assert.equal(v.categories.find(x=>x.category==='credit').status,'unavailable');assert.equal(v.categories.find(x=>x.category==='employment').status,'unavailable');assert.equal(v.categories.find(x=>x.category==='sep').status,'missing');
 const extra=[rec('future',{publishedAt:event.publishedAt,availableAt:event.publishedAt}),rec('other',{eventId:'other'})];assert.deepEqual(reviewTransitionEvidence(packet([...r,...extra]),event,opts),v);assert.equal(v.modelEligible,false);
});
test('schema, duplicate id, timestamp order, consent and future selected event fail closed',()=>{
 const r=rec('a');assert.throws(()=>readTransitionEvidence(packet([r])));assert.throws(()=>readTransitionEvidence(packet([r,r]),opts));assert.throws(()=>readTransitionEvidence(packet([{...r,availableAt:'2020-01-10T08:00:00Z'}]),opts));assert.throws(()=>readTransitionEvidence(packet([{...r,category:'unsupported'}]),opts));assert.throws(()=>readTransitionEvidence(packet([{...r,account:'private'}]),opts));assert.throws(()=>reviewTransitionEvidence(packet([r]),event,{...opts,asOf:'2020-01-01T00:00:00Z'}));
});
