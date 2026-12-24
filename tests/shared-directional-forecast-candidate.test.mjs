import test from 'node:test';import assert from 'node:assert/strict';
import {reviewDirectionalForecastCandidate} from '../src/analysis/shared-directional-forecast-candidate.mjs';
const h='a'.repeat(64),anchor='2024-01-02',issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=['2024-01-03','2024-01-04','2024-01-05','2024-01-08','2024-01-09'];
const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h}));
const fixture=()=>({format:'INVESTLAB_DIRECTIONAL_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon:5,direction:'up',movePct:10,decisionThreshold:.5,models,windows:[{anchor,issuedAt,inputAvailableThrough,sessions}]},observations:[{date:anchor,close:100,availableAt:inputAvailableThrough,sourceRef:'fixture'}],issues:models.map((m,i)=>({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash:h,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:i?.2:.7}))});
const opt={asOf:'2024-01-02T23:00:00Z',anchor,consent:true,context:{rationale:'합성 지지',counterEvidence:'합성 반론',invalidation:'별도 확인'}};
test('pre-window declared model values only; no calibrated probability, range or notice',()=>{const r=reviewDirectionalForecastCandidate(fixture(),opt);assert.equal(r.status,'review-candidate');assert.equal(r.direction,'up');assert.equal(r.eventMovePct,10);assert.equal(r.targetTo,'2024-01-09');assert.deepEqual(r.declaredModelResults.map(x=>x.thresholdMet),[true,false]);assert.equal(r.actualProbability,null);assert.equal(r.actualRange,null);assert.equal(r.popupEligible,false);assert.equal(r.notice,null);});
test('incomplete issue, changed reference and after-start withhold preview',()=>{const p=fixture();p.issues.pop();assert.equal(reviewDirectionalForecastCandidate(p,opt).reason,'incomplete-model-or-baseline');const q=fixture();q.issues[0].referenceClose=101;assert.equal(reviewDirectionalForecastCandidate(q,opt).reason,'incomplete-model-or-baseline');assert.equal(reviewDirectionalForecastCandidate(fixture(),{...opt,asOf:'2024-01-03T00:00:00Z'}).reason,'not-pre-window');});
test('simulation, consent and context checks prevent misuse',()=>{const p=fixture();p.plan.mode='historical-simulation';assert.equal(reviewDirectionalForecastCandidate(p,opt).reason,'historical-simulation');assert.throws(()=>reviewDirectionalForecastCandidate(fixture(),{...opt,consent:false}));assert.throws(()=>reviewDirectionalForecastCandidate(fixture(),{...opt,context:{rationale:'합성'}}));});
test('25-53/54/59 fixed boundary is not an estimate and threshold equality counts',()=>{
 for(const direction of ['up','down']){
  const p=fixture();p.plan.direction=direction;p.plan.ticker=direction==='up'?'NDX':'SPX';
  const run=()=>reviewDirectionalForecastCandidate(p,opt);
  assert.ok(Math.abs(run().comparison.boundary-(direction==='up'?110:90))<1e-9);
  assert.equal(run().comparison.agreement,'split');
  p.issues[1].probability=.5;assert.equal(run().comparison.agreement,'all');
  p.issues.forEach(i=>i.probability=.49);assert.equal(run().comparison.agreement,'none');
  assert.equal(run().actualRange,null);assert.equal(run().actualProbability,null);
 }
});
test('25-59 late or different inputs withhold agreement and incomplete records have no preview',()=>{
 const p=fixture(),run=()=>reviewDirectionalForecastCandidate(p,opt);
 p.issues[1].inputHash='b'.repeat(64);
 assert.equal(run().comparison.agreement,null);assert.equal(run().comparison.sameInput,false);
 p.issues[1].inputHash=h;p.issues[0].recordedAt=opt.asOf;
 const r=run();assert.equal(r.comparison.agreement,null);assert.equal(r.comparison.atIssue,false);
 assert.equal(r.declaredModelResults.length,2);assert.equal(r.actualAlertsEnabled,false);
 p.issues.pop();assert.equal(run().comparison,null);
});

test('25-53/54 distinguish unavailable baseline from elapsed window and list missing models',()=>{
 for(const direction of ['up','down']){
  const p=fixture();p.plan.direction=direction;
  p.issues.shift();p.observations[0].availableAt=issuedAt;
  const r=reviewDirectionalForecastCandidate(p,opt);
  assert.equal(r.reason,'incomplete-model-or-baseline');
  assert.equal(r.coverage.baseline,'late');
  assert.deepEqual(r.coverage.missingModels,['A']);
  assert.deepEqual(r.declaredModelResults,[]);assert.equal(r.notice,null);
 }
});
