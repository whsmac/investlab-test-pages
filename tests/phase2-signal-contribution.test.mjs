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

test('24-22 audit distinguishes declared prior evidence and excluded late evidence without scoring excluded rows',()=>{const p=fixture();p[1].evidence[1].availableAt=day(9)+'T21:00:00Z';const r=run(p),[a,b]=r.audit;assert.equal(a.issuedAt,p[0].plan.windows[0].issuedAt);assert.equal(a.inputAvailableThrough,p[0].plan.windows[0].inputAvailableThrough);assert.equal(a.evidenceAvailableAt,a.inputAvailableThrough);assert.equal(a.evidenceSourceRef,'fixture');assert.equal(a.firstAvailableVerified,false);assert.equal(a.baselineWarning,false);assert.equal(a.augmentedWarning,true);assert.equal(a.firstHitSession,2);assert.equal(a.firstHitDate,day(3));assert.equal(b.status,'evidence-after-cutoff');assert.equal(b.evidenceAvailableAt,day(9)+'T21:00:00Z');assert.equal(b.baselineProbability,undefined);assert.equal(b.brierImprovement,undefined);assert.equal(r.n,1);assert.equal(r.causalityVerified,false);assert.equal(r.actualEvaluatedWindows,0);});

test('threshold equality, lost detections and resolved false alarms use separate denominators',()=>{
 const p=fixture();p[0].issues.forEach((x,i)=>x.probability=[.5,.49,.5,.1][i]);
 const r=run(p),x=r.changes.all;
 assert.equal(x.event.lost,1);assert.equal(x.quiet.lost,1);
 assert.equal(x.recallChange,r.recallChange);assert.equal(x.falsePositiveRateChange,r.falsePositiveRateChange);
 assert.equal(x.recallChange,-1);assert.equal(x.falsePositiveRateChange,-1);
 assert.equal(r.changes.met.falsePositiveRateChange,null);assert.equal(r.changes.unmet.recallChange,null);
});
test('unchanged decisions still affect probability loss and changes balance',()=>{
 const r=run(),x=r.changes.all;
 assert.equal(x.event.added,1);assert.equal(x.quiet.neither,1);
 assert.ok(x.unchangedGain>0);assert.ok(Math.abs(x.changedGain+x.unchangedGain-r.brierImprovement)<1e-12);
 const p=fixture();p[0].issues.forEach((x,i)=>x.probability=[.5,.8,.2,.5][i]);
 const y=run(p).changes.all;assert.equal(y.event.both,1);assert.equal(y.quiet.added,1);
});
test('strict recording and simulated periods never mix or reinstate late evidence',()=>{
 const p=fixture();p[0].issues[0].recordedAt=day(1)+'T22:00:01Z';
 const x=run(p).changes;assert.equal(x.atIssue.n,1);assert.equal(x.delayed.event.added,1);
 p[1].evidence[0].availableAt=day(1)+'T21:00:01Z';
 assert.equal(run(p).changes.delayed.n,0);
 p[0].plan.mode='historical-simulation';const y=run(p).changes;
 assert.equal(y.simulation.n,1);assert.equal(y.atIssue.n,0);assert.equal(y.atIssue.changedGain,null);
});
test('24-22 state by recording time conserves the admitted cohort and its score',()=>{
 const p=fixture();p[0].issues[0].recordedAt=day(1)+'T22:00:01Z';
 const r=run(p),groups=r.changes.byTiming,parts=Object.values(groups).flatMap(Object.values);
 assert.equal(groups.delayed.met.event.added,1);
 assert.equal(groups['at-issue'].unmet.quietCount,1);
 assert.equal(groups['at-issue'].met.n,0);
 assert.equal(groups.delayed.met.falsePositiveRateChange,null);
 assert.equal(groups['at-issue'].unmet.recallChange,null);
 assert.equal(parts.reduce((n,x)=>n+x.n,0),r.n);
 assert.ok(Math.abs(parts.reduce((n,x)=>n+x.n*(x.changedGain+x.unchangedGain),0)/r.n-r.brierImprovement)<1e-12);
 p[1].evidence.reverse();assert.deepEqual(run(p).changes.byTiming,groups);
 p[1].evidence[1].availableAt=day(1)+'T21:00:01Z';
 assert.equal(run(p).changes.byTiming.delayed.met.n,0);
 p[0].plan.mode='historical-simulation';
 const sim=run(p).changes.byTiming;
 assert.equal(sim.simulation.unmet.n,1);assert.equal(sim['at-issue'].unmet.n,0);
 assert.equal(sim.simulation.met.changedGain,null);
});
