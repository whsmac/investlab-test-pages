import test from 'node:test';
import assert from 'node:assert/strict';
import {createHypothesisReviewHistory} from '../src/analysis/shared-hypothesis-history-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const asOf='2024-02-01T00:00:00Z';
const packet=(targetDate='2024-01-12',observedClose=105)=>({format:'INVESTLAB_FORECAST_CASE_LOCAL_V1',case:{ticker:'NDX',mode:'declared-issued',seriesId:'case-'+targetDate,version:1,modelId:'A',modelVersion:'v1',parametersHash:'a'.repeat(64),inputHash:'b'.repeat(64),baseDate:'2024-01-02',targetDate,issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',baseClose:100,predictedClose:110,observedClose,baseAvailableAt:'2024-01-02T21:00:00Z',targetAvailableAt:targetDate+'T21:00:00Z',baseSourceRef:'synthetic-base',targetSourceRef:'synthetic-target'}});
const entry={id:id(1),entry_kind:'derived',created_at:'2024-01-01T00:00:00Z'};
const plan=()=>({hypothesisId:id(1),planId:id(2),hypothesis:'합성 가설',recordedAt:'2024-01-31T00:00:00Z',ticker:'NDX',modelId:'A',modelVersion:'v1',from:'2024-01-10',to:'2024-01-20',studyMode:'retrospective',criterion:{metric:'direction',maxAbsErrorPctPoints:null},minCases:2,requiredRate:0.75});
const opts={asOf,consent:true};
test('registration requires derived source, chronology and consent',()=>{
 const h=createHypothesisReviewHistory();
 for(const e of [{...entry,id:id(3)},{...entry,entry_kind:'feedback'},{...entry,created_at:'2024-02-02T00:00:00Z'}])assert.throws(()=>h.register(e,plan(),opts));
 assert.throws(()=>h.register(entry,plan(),{asOf}));
 assert.equal(h.list(entry.id).length,0);
});
test('immutable plan ID and isolated snapshots',()=>{
 const h=createHypothesisReviewHistory(),p=plan(),first=h.register(entry,p,opts);first.hypothesis='changed';p.criterion.metric='changed';
 assert.deepEqual(h.register(entry,plan(),opts),plan());
 assert.throws(()=>h.register(entry,{...plan(),requiredRate:0.5},opts));
 assert.equal(h.list(entry.id).length,1);assert.deepEqual(h.list(entry.id)[0].plan,plan());
});
test('append-only evaluation versions retain original packets and results',()=>{
 const h=createHypothesisReviewHistory();h.register(entry,plan(),opts);
 const a=packet(),r=h.evaluate(id(2),[a],opts);assert.equal(r.version,1);assert.equal(r.result.descriptiveResult,'insufficient');
 a.case.observedClose=90;r.packets[0].case.observedClose=1;r.result.rate=0;
 const b=h.evaluate(id(2),[packet(),packet('2024-01-15')],{...opts,asOf:'2024-02-02T00:00:00Z'});
 assert.equal(b.version,2);assert.equal(b.result.descriptiveResult,'criterion-met');assert.equal(b.result.modelEligible,false);
 const rows=h.list(entry.id);assert.equal(rows[0].runs[0].packets[0].case.observedClose,105);assert.equal(rows[0].runs[0].result.rate,1);
 rows[0].runs.length=0;assert.equal(h.list(entry.id)[0].runs.length,2);
 assert.throws(()=>h.evaluate(id(2),[packet()],opts));assert.equal(h.list(entry.id)[0].runs.length,2);
});
test('invalid cases and missing consent never create history; reset clears all',()=>{
 const h=createHypothesisReviewHistory();assert.throws(()=>h.evaluate(id(2),[],opts));h.register(entry,plan(),opts);
 assert.throws(()=>h.evaluate(id(2),[packet(),packet()],opts));assert.throws(()=>h.evaluate(id(2),[],{asOf}));
 assert.equal(h.list(entry.id)[0].runs.length,0);assert.deepEqual(h.list(id(99)),[]);
 h.reset();assert.deepEqual(h.list(entry.id),[]);assert.throws(()=>h.evaluate(id(2),[],opts));
});
test('23-84 immutable case identity across non-adjacent evaluations, corrections require distinct versions',()=>{
 const h=createHypothesisReviewHistory();h.register(entry,plan(),opts);
 const first=packet();
 h.evaluate(id(2),[first],opts);
 h.evaluate(id(2),[packet('2024-01-15')],opts);
 const changed=packet('2024-01-12',99);
 assert.throws(()=>h.evaluate(id(2),[packet('2024-01-17'),changed],opts),/기존 평가 v1/);
 const sourceChange=packet();sourceChange.case.targetSourceRef='revised';
 assert.throws(()=>h.evaluate(id(2),[sourceChange],opts),/같은 사례 버전/);
 assert.equal(h.list(entry.id)[0].runs.length,2);
 const reordered={...first,case:Object.fromEntries(Object.entries(first.case).reverse())};
 assert.equal(h.evaluate(id(2),[reordered],opts).version,3);
 changed.case.version=2;
 const correction=h.evaluate(id(2),[changed],opts);
 assert.equal(correction.version,4);
 assert.equal(correction.result.modelEligible,false);
 assert.equal(h.list(entry.id)[0].runs[0].packets[0].case.observedClose,105);
});
import {compareHypothesisRuns} from '../src/analysis/shared-hypothesis-history-review.mjs';
test('19 distinguish case revisions and replacements from additions and exclusions',()=>{
 const h=createHypothesisReviewHistory();h.register(entry,plan(),opts);
 const before=h.evaluate(id(2),[packet(),packet('2024-01-15'),packet('2024-01-16'),packet('2024-01-17')],opts);
 const revised=packet('2024-01-12',99);revised.case.version=2;
 const changed=packet('2024-01-15');changed.case.seriesId='other';
 const after=h.evaluate(id(2),[changed,revised,packet('2024-01-17'),packet('2024-01-18')],opts);
 const diff=compareHypothesisRuns(before,after);
 assert.deepEqual(diff.counts,{same:1,added:1,removed:1,revised:1,replaced:1});
 assert.deepEqual(diff.rows.map(x=>x.kind),['revised','replaced','removed','added']);
 assert.equal(diff.rows[0].previous.met,true);assert.equal(diff.rows[0].current.met,false);
 assert.equal(diff.modelEligible,false);
 assert.throws(()=>compareHypothesisRuns(after,before));
 after.result.plan.planId=id(8);assert.throws(()=>compareHypothesisRuns(before,after));
});
test('19/23-84 archive restores plans and recalculates at original cutoffs without imported decisions',()=>{
 const h=createHypothesisReviewHistory(),source={...entry,title:'original',parent_ids:[id(9)]};
 h.register(source,plan(),opts);
 h.evaluate(id(2),[packet()],opts);
 h.evaluate(id(2),[packet(),packet('2024-01-15')],opts);
 h.register(source,{...plan(),planId:id(3)},opts);
 const raw=JSON.parse(h.export(source,opts));
 assert.deepEqual(Object.keys(raw.records[0].evaluations[0]),['asOf','packets']);
 const restored=createHypothesisReviewHistory();
 assert.deepEqual(restored.restore(source,raw,opts),{restoredCount:2,evaluationCount:2,modelEligible:false});
 assert.deepEqual(restored.list(entry.id),h.list(entry.id));
 assert.throws(()=>restored.restore(source,raw,opts));
 assert.throws(()=>h.export(source,{asOf}));
 restored.reset();
 assert.throws(()=>restored.restore(source,raw,{asOf}));
 assert.throws(()=>restored.restore({...source,title:'changed'},raw,opts));
 assert.deepEqual(restored.list(entry.id),[]);
});
test('23-84 invalid last run, approval claims and changed source cannot partially restore history',()=>{
 const h=createHypothesisReviewHistory();
 h.register(entry,plan(),opts);
 h.evaluate(id(2),[packet()],opts);h.evaluate(id(2),[packet()],opts);
 const raw=JSON.parse(h.export(entry,opts));
 for(const change of [
  x=>x.modelEligible=true,x=>x.records[0].plan.approved=true,
  x=>x.records[0].evaluations[1].result={modelEligible:true},
  x=>x.records[0].evaluations[1].packets[0].case.observedClose=99,
  x=>x.records[0].evaluations[1].asOf='2025-01-01T00:00:00Z',
  x=>x.records[0].evaluations[1].asOf='2024-01-31T01:00:00Z',
  x=>x.records.push(x.records[0])
 ]){
  const copy=structuredClone(raw),target=createHypothesisReviewHistory();change(copy);
  assert.throws(()=>target.restore(entry,copy,opts));
  assert.deepEqual(target.list(entry.id),[]);
 }
});
test('23-84 plan switching and file restore cannot bypass shared case identity within a study',()=>{
 const h=createHypothesisReviewHistory();
 h.register(entry,plan(),opts);
 h.register(entry,{...plan(),planId:id(3),criterion:{metric:'absolute-error',maxAbsErrorPctPoints:4}},opts);
 h.evaluate(id(2),[packet()],opts);
 const changed=packet('2024-01-12',99);
 assert.throws(()=>h.evaluate(id(3),[packet('2024-01-15'),changed],opts),/같은 사례 버전/);
 h.evaluate(id(3),[packet('2024-01-15',102),packet()],opts);
 const raw=JSON.parse(h.export(entry,opts));
 const target=createHypothesisReviewHistory();
 const altered=structuredClone(raw);altered.records[1].evaluations[0].packets[1]=changed;
 assert.throws(()=>target.restore(entry,altered,opts),/같은 사례 버전/);
 assert.equal(target.list(entry.id).length,0);
 target.restore(entry,raw,opts);
 assert.throws(()=>target.evaluate(id(2),[packet('2024-01-15',109)],opts),/같은 사례 버전/);
 changed.case.version=2;
 assert.equal(target.evaluate(id(3),[changed],opts).version,2);
 target.reset();target.register(entry,plan(),opts);
 assert.equal(target.evaluate(id(2),[packet('2024-01-12',99)],opts).version,1);
});
test('19/23-84 revised forecast series keep their original dates and reference price even on restore',()=>{
 const h=createHypothesisReviewHistory();h.register(entry,plan(),opts);
 h.evaluate(id(2),[packet()],opts);
 for(const patch of [{baseDate:'2024-01-01'},{baseClose:99},{targetDate:'2024-01-11'}]){
  const changed=packet();Object.assign(changed.case,patch,{version:2});
  assert.throws(()=>h.evaluate(id(2),[changed],opts),/예측 계열/);
  const raw=JSON.parse(h.export(entry,opts));
  raw.records[0].evaluations.push({asOf,packets:[changed]});
  const restored=createHypothesisReviewHistory();
  assert.throws(()=>restored.restore(entry,raw,opts),/예측 계열/);
  assert.equal(restored.list(entry.id).length,0);
 }
 assert.equal(h.list(entry.id)[0].runs.length,1);
});
