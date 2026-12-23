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
