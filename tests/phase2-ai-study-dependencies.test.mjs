import test from 'node:test';import assert from 'node:assert/strict';
import {auditExistingAiStudies,auditAiStudyDependencies} from '../scripts/audit-phase2-ai-study-dependencies.mjs';
import {auditExistingAi} from '../scripts/audit-phase2-stored-ai-evidence.mjs';
test('downward and upward patterns remain separate and null, not observed zero',()=>{
 const r=auditExistingAiStudies();assert.deepEqual(r.summary,{studies:9,blocked:9,verifiedCommonWindows:0});
 const get=id=>r.studies.find(x=>x.id===id);
 assert.deepEqual(get('downward-pattern').dependencies.map(x=>x.id),['output-per-hour','processing-price']);
 assert.deepEqual(get('upward-pattern').dependencies.map(x=>x.id),['ai-data-center-capex','ai-electricity-demand','ai-service-quantity']);
 const b=get('balanced-core-price-context');assert.equal(b.minimumConsecutiveLevels,3);assert.equal(b.dependencies.length,7);assert.equal(b.dependencies.find(x=>x.id==='core-cpi-sa-quarterly').status,'different-measure');
 assert.ok(get('expectation-context').additionalPrerequisites.includes('four-quarter-realized-outcome'));
 assert.ok(r.studies.every(x=>x.observedPattern===null&&x.observedEffect===null&&x.verifiedCommonWindows===0));
 assert.deepEqual(r.balancedPressure,{downwardObserved:null,upwardObserved:null,netPressureScore:null,contributionToInflation:null});
 assert.equal(r.modelEligible,false);assert.equal(r.alertEligible,false);assert.equal(r.actualEmpiricalResults,null);
});
test('metadata checker fails closed on relabeled or missing inputs',()=>{
 const e=auditExistingAi();assert.throws(()=>auditAiStudyDependencies({...e,modelEligible:true}));
 assert.throws(()=>auditAiStudyDependencies({...e,inputs:e.inputs.filter(x=>x.id!=='processing-price')}));
 assert.throws(()=>auditAiStudyDependencies({...e,inputs:e.inputs.map(x=>x.id==='processing-price'?{...x,verified:true,usableObservationRows:10}:x)}));
});
