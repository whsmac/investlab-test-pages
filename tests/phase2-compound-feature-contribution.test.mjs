import test from 'node:test';import assert from 'node:assert/strict';
import {reviewCompoundFeatureContribution as review,COMPOUND_GROUPS as groups} from '../src/analysis/phase2-compound-feature-contribution.mjs';
import {packet,day,h,j,features,names} from './compound-feature-fixture.mjs';
const run=(p=packet())=>review(p,{consent:true,asOf:'2024-02-01T00:00:00Z'});
test('six variants share full evidence cohort and separate chronological holdout',()=>{const x=run();assert.equal(x.domainCount,16);assert.equal(x.registryCount,40);for(const s of x.summaries){assert.equal(s.n,2);assert.equal(s.results.length,6);assert.equal(s.results[5].maeImprovement,5.5);assert.ok(Math.abs(s.results[5].brierImprovement-.235)<1e-9);assert.equal(s.compoundVsGroups.length,4);assert.equal(s.minimumSampleMet,false)}assert.equal(x.interactionEffectIdentified,false);assert.equal(x.modelEligible,false)});
test('missing and late domain data removes full common sample',()=>{const p=packet();p.evidence=p.evidence.filter(e=>!(e.anchor===day(15)&&e.feature==='R16'));p.evidence.find(e=>e.anchor===day(22)&&e.feature==='I40').availableAt=day(23)+'T00:00:00Z';const x=run(p);assert.equal(x.summaries[1].n,0);assert.equal(x.audit[2].excludedFeatures[0].feature,'R16');assert.equal(x.audit[3].excludedFeatures[0].status,'late');assert.equal(x.summaries[1].results[5].maeImprovement,null)});
test('declared input hash mismatch and missing forecast excluded for every variant',()=>{const p=packet();p.links[0].inputHashes.compound=h;p.forecast.forecasts.pop();const x=run(p);assert.equal(x.audit[0].status,'input-link-mismatch');assert.equal(x.audit[3].status,'missing-or-duplicate-forecast');assert.ok(x.summaries.every(s=>s.n===1))});
test('wrong feature set, missing registry role, changed recipe, late lock rejected',()=>{for(const m of [p=>p.models.risk.features.pop(),p=>delete p.design.definitions.R16,p=>p.models.ma.recipeHash=j,p=>p.design.lockedAt=day(15)+'T00:00:00Z']){const p=packet();m(p);assert.throws(()=>run(p))}});
test('inconsistent outcomes and duplicate feature rejected, no consent forbidden',()=>{const p=packet();p.forecast.observations.find(r=>r.date===day(6)).close=88;assert.equal(run(p).audit[0].status,'observation-link-mismatch');p.evidence.push({...p.evidence[0]});assert.throws(()=>run(p));assert.throws(()=>review(packet(),{asOf:'2024-02-01T00:00:00Z'}))});
test('planned holdout keeps overlapping windows in denominator without admitting them',()=>{
 const p=packet(),anchor=day(16);
 p.warning.plan.windows.splice(3,0,{anchor,issuedAt:anchor+'T22:00:00Z',inputAvailableThrough:anchor+'T21:00:00Z',sessions:[17,18,19,20,21].map(day)});
 const r=run(p),s=r.summaries[1];
 assert.deepEqual([r.audit[3].status,r.audit[3].split,s.planned,s.n],['overlap','holdout',3,2]);
 assert.ok(s.results.every(v=>v.n===2));
});
