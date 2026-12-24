import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareHypothesisPlan,evaluateHypothesisCases} from '../src/analysis/shared-hypothesis-verification-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const asOf='2024-02-01T00:00:00Z', opts={asOf};
const plan=()=>({hypothesisId:id(1),planId:id(2),hypothesis:'합성 가설',recordedAt:'2024-01-01T00:00:00Z',ticker:'NDX',modelId:'A',modelVersion:'v1',from:'2024-01-10',to:'2024-01-20',studyMode:'declared-prospective',criterion:{metric:'direction',maxAbsErrorPctPoints:null},minCases:2,requiredRate:0.75});
const packet=(targetDate='2024-01-12',observedClose=105,overrides={})=>({format:'INVESTLAB_FORECAST_CASE_LOCAL_V1',case:{ticker:'NDX',mode:'declared-issued',seriesId:'case-'+targetDate,version:1,modelId:'A',modelVersion:'v1',parametersHash:'a'.repeat(64),inputHash:'b'.repeat(64),baseDate:'2024-01-02',targetDate,issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',baseClose:100,predictedClose:110,observedClose,baseAvailableAt:'2024-01-02T21:00:00Z',targetAvailableAt:targetDate+'T21:00:00Z',baseSourceRef:'synthetic-base',targetSourceRef:'synthetic-target',...overrides}});
test('declared plan validates exact fields, target scope and criterion',()=>{
 const p=plan();assert.deepEqual(prepareHypothesisPlan(p,opts),p);
 for(const patch of [{ticker:'TSLA'},{minCases:1},{requiredRate:0},{requiredRate:1.01},{recordedAt:'2024-02-02T00:00:00Z'},{from:'2024-01-21'},{private_balance:100},{criterion:{metric:'direction',maxAbsErrorPctPoints:5}},{criterion:{metric:'absolute-error',maxAbsErrorPctPoints:-1}}])assert.throws(()=>prepareHypothesisPlan({...p,...patch},opts));
});
test('criterion met remains unverified and ineligible for model use',()=>{
 const p=plan(), r=evaluateHypothesisCases(p,[packet('2024-01-15'),packet()],opts);
 assert.equal(r.caseCount,2);assert.equal(r.metCount,2);assert.equal(r.rate,1);assert.equal(r.descriptiveResult,'criterion-met');
 assert.deepEqual(r.cases.map(c=>c.targetDate),['2024-01-12','2024-01-15']);
 assert.equal(r.reviewStatus,'unverified');assert.equal(r.cohortCompleteness,'unknown');assert.equal(r.independentlyVerified,false);assert.equal(r.causalConclusion,null);assert.equal(r.modelEligible,false);assert.equal(r.approvalRequired,true);
});
test('direction miss and absolute error criterion remain distinct',()=>{
 const p=plan(),cases=[packet(),packet('2024-01-15',95)];
 let r=evaluateHypothesisCases(p,cases,opts);assert.equal(r.rate,0.5);assert.equal(r.descriptiveResult,'criterion-not-met');
 r=evaluateHypothesisCases({...p,criterion:{metric:'absolute-error',maxAbsErrorPctPoints:5},requiredRate:0.5},cases,opts);
 assert.equal(r.metCount,1);assert.equal(r.descriptiveResult,'criterion-met');assert.equal(r.modelEligible,false);
});
test('insufficient sample or open evaluation period cannot meet criterion',()=>{
 const p=plan();assert.equal(evaluateHypothesisCases(p,[],opts).rate,null);assert.equal(evaluateHypothesisCases(p,[packet()],opts).descriptiveResult,'insufficient');
 const r=evaluateHypothesisCases({...p,to:'2024-02-01'},[packet(),packet('2024-01-15')],opts);
 assert.equal(r.completeWindow,false);assert.equal(r.descriptiveResult,'insufficient');
});
test('duplicate targets, duplicate case keys and mismatched scope are rejected',()=>{
 const p=plan(),a=packet();
 assert.throws(()=>evaluateHypothesisCases(p,[a,a],opts));
 assert.throws(()=>evaluateHypothesisCases(p,[a,packet('2024-01-12',105,{seriesId:'another'})],opts));
 assert.throws(()=>evaluateHypothesisCases(p,[a,packet('2024-01-15',105,{seriesId:a.case.seriesId})],opts));
 for(const patch of [{ticker:'SPX'},{modelId:'B'},{modelVersion:'v2'},{observedClose:0},{private_balance:100}])assert.throws(()=>evaluateHypothesisCases(p,[packet('2024-01-15',105,patch)],opts));
 assert.throws(()=>evaluateHypothesisCases(p,[packet('2024-01-25')],opts));
});
test('declared prospective study rejects retrospective simulation and earlier issuance',()=>{
 const p=plan(),historical=packet('2024-01-12',105,{mode:'historical-simulation'});
 assert.throws(()=>evaluateHypothesisCases(p,[historical],opts));
 assert.throws(()=>evaluateHypothesisCases({...p,recordedAt:'2024-01-03T00:00:00Z'},[packet()],opts));
 assert.throws(()=>prepareHypothesisPlan({...p,recordedAt:'2024-01-10T00:00:00Z'},opts));
 const r=evaluateHypothesisCases({...p,studyMode:'retrospective',recordedAt:'2024-01-31T00:00:00Z'},[historical],opts);
 assert.equal(r.cases[0].mode,'historical-simulation');assert.equal(r.modelEligible,false);
 assert.throws(()=>evaluateHypothesisCases(p,[packet('2024-01-15',105,{targetAvailableAt:'2024-02-02T21:00:00Z'})],opts));
});
test('19 separate declared timing, late notes and retrospective outcome availability at exact cutoffs',()=>{
 const p={...plan(),studyMode:'retrospective'};
 for(const [recordedAt,expected] of [['2024-01-02T21:00:00Z','by-cutoff'],['2024-01-02T21:00:01Z','after-cutoff'],['2024-01-12T21:00:00Z','outcome-available']]){
  const r=evaluateHypothesisCases({...p,recordedAt},[packet(),packet('2024-01-15',105,{recordedAt:'2024-01-02T22:01:00Z'}),packet('2024-01-17',105,{mode:'historical-simulation'})],opts);
  assert.deepEqual(r.cases.map(x=>x.timing),['at-issue','delayed','simulation']);
  assert.equal(r.cases[0].planTiming,expected);
  assert.equal(r.modelEligible,false);
 }
 assert.throws(()=>evaluateHypothesisCases(p,[packet(),packet('2024-01-15',105,{seriesId:packet().case.seriesId,version:2})],opts),/예측 계열/);
});
