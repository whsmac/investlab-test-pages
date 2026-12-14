import test from 'node:test';import assert from 'node:assert/strict';import {reviewSignalContribution} from '../src/analysis/phase2-signal-contribution.mjs';
const h='a'.repeat(64),j='b'.repeat(64),day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
function fixture(){
 const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h})),windows=[],observations=[],issues=[],evidence=[];
 for(const [k,i] of [1,8].entries()){
  const anchor=day(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=[1,2,3,4,5].map(n=>day(i+n));
  windows.push({anchor,issuedAt,inputAvailableThrough,sessions});
  observations.push(...[anchor,...sessions].map((date,n)=>({date,close:k===0&&n===2?89:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'})));
  for(const m of models)issues.push({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash:m.id==='A'?h:j,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:m.id==='A'?.4:k===0?.8:.1});
  evidence.push({anchor,definitionHash:h,availableAt:inputAvailableThrough,evidenceHash:h,sourceRef:'fixture',baselineInputHash:h,augmentedInputHash:j,commonInputHash:h,state:k===0});
 }
 const variant=(id,features)=>({id,version:'v1',parametersHash:h,recipeHash:h,trainingDataHash:h,trainingAvailableThrough:'2023-12-01T00:00:00Z',features});
 return [{format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon:5,dropPct:10,decisionThreshold:.5,models,windows},observations,issues},{format:'INVESTLAB_SIGNAL_ABLATION_LOCAL_V1',signal:{id:'vix',label:'VIX',definitionHash:h},baseline:variant('A',['price']),augmented:variant('B',['price','vix']),evidence}];
}
const opt={consent:true,asOf:'2024-02-01T00:00:00Z'},run=(p=fixture())=>reviewSignalContribution(...p,opt);
test('same sample probability loss improvement and warning tradeoff',()=>{const r=run();assert.equal(r.n,2);assert.ok(Math.abs(r.brierImprovement-.235)<1e-10);assert.equal(r.recallChange,1);assert.equal(r.falsePositiveRateChange,0);assert.equal(r.states[0].n,1);assert.equal(r.states[1].n,1);assert.equal(r.actualEvaluatedWindows,0);});
test('missing and late evidence excluded from both variants',()=>{const p=fixture();p[1].evidence.shift();p[1].evidence[0].availableAt=day(9)+'T21:00:00Z';const r=run(p);assert.equal(r.n,0);assert.equal(r.basePairedCount,2);assert.deepEqual(r.audit.map(x=>x.status),['evidence-missing','evidence-after-cutoff']);assert.equal(r.brierImprovement,null);});
test('single added feature and equal training recipe required',()=>{for(const mutate of [p=>p[1].augmented.features.push('other'),p=>p[1].augmented.recipeHash=j,p=>p[1].augmented.trainingDataHash=j,p=>p[1].baseline.features.push('vix')]){const p=fixture();mutate(p);assert.throws(()=>run(p));}});
test('training and input linkage cutoff, missing signal distinct from false',()=>{let p=fixture();p[1].baseline.trainingAvailableThrough=p[1].augmented.trainingAvailableThrough=day(3)+'T00:00:00Z';p[1].evidence[1].augmentedInputHash=h;assert.deepEqual(run(p).audit.map(x=>x.status),['training-after-cutoff','input-link-mismatch']);p=fixture();Object.assign(p[1].evidence[0],{state:null,availableAt:null,evidenceHash:null,sourceRef:null});assert.equal(run(p).audit[0].status,'evidence-missing');assert.equal(run(p).states[1].n,1);});
test('no outcome or model promotion from missing cohort or simulation',()=>{const p=fixture();p[0].issues.pop();p[0].plan.mode='historical-simulation';const r=run(p);assert.equal(r.n,1);assert.equal(r.audit[1].status,'missing-issue');assert.equal(r.mode,'historical-simulation');assert.equal(r.modelPromotionAllowed,false);assert.equal(r.trainingEquivalenceVerified,false);});
