import test from 'node:test';
import assert from 'node:assert/strict';
import {EXERCISE_NOTICES,EXERCISE_NOTICE_REVIEW,exerciseNoticePreflight} from '../src/market/phase15-nyfed-exercise-preflight.mjs';
import {collectionPlan,assertRecurringRoute} from '../src/market/phase15-recurring-policy.mjs';

test('official 12 notices / 17 planned exercises, declared ET metadata only',()=>{
 assert.equal(EXERCISE_NOTICES.length,17);
 assert.equal(new Set(EXERCISE_NOTICES.map(x=>x.sourceUrl)).size,12);
 assert.deepEqual(['2024','2025','2026'].map(y=>EXERCISE_NOTICES.filter(x=>x.operationDate.startsWith(y)).length),[4,9,4]);
 assert.equal(EXERCISE_NOTICES.filter(x=>x.operationType==='Reverse Repo').length,6);
 for(const n of EXERCISE_NOTICES){
  assert.ok(n.noticeDate<n.operationDate&&n.operationDate>=EXERCISE_NOTICE_REVIEW.from&&n.operationDate<=EXERCISE_NOTICE_REVIEW.through);
  assert.equal(Object.keys(n).length,7);
  const x=exerciseNoticePreflight({...n,operationId:'synthetic',totalAmtAccepted:'not-read'});
  assert.deepEqual(x,{status:'announced-exercise-candidate',notices:[n],regularVerified:false,collectionAllowed:false});
 }
});
test('same day two types, morning exercise, weekend and forward start, never infer regular',()=>{
 const dual=EXERCISE_NOTICES.filter(x=>x.operationDate==='2025-01-24');assert.equal(dual.length,2);
 for(const d of dual){assert.equal(d.maturityDate,'2025-01-27');assert.equal(exerciseNoticePreflight({...d,closeTime:'13:15'}).status,'ambiguous-exercise-date');}
 const morning=EXERCISE_NOTICES.find(x=>x.closeTime==='08:30');assert.equal(morning.operationDate,'2025-03-05');
 const forward=EXERCISE_NOTICES.find(x=>x.operationDate==='2026-10-20');assert.equal(forward.settlementDate,'2026-10-21');
 assert.equal(exerciseNoticePreflight({...forward,settlementDate:forward.operationDate}).status,'ambiguous-exercise-date');
 for(const row of [{...forward,operationDate:'2026-10-19'},{...forward,operationDate:'2023-10-19'},{...forward,operationType:'Reverse Repo'}]){
  assert.deepEqual(exerciseNoticePreflight(row),{status:'unclassified',notices:[],regularVerified:false,collectionAllowed:false});
 }
 for(const row of [null,{...forward,operationDate:'2026-02-30'},{...forward,closeTime:'24:00'},{...forward,settlementDate:'2026-10-19'},{...forward,maturityDate:forward.settlementDate},{...forward,operationType:'repo'}])assert.equal(exerciseNoticePreflight(row).status,'invalid-metadata');
 for(const id of ['on_rrp','srf']){assert.equal(collectionPlan(id).state,'recurring');assert.equal(collectionPlan(id).route,'nyfed-overnight-ops');assert.match(collectionPlan(id).reason,/시험 포함/);assert.throws(()=>assertRecurringRoute(id,'nyfed'));}
});
