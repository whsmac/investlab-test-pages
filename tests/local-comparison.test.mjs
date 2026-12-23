import test from 'node:test';import assert from 'node:assert/strict';import {prepareLocalComparison,runLocalComparison,sampleComparisonInput} from '../src/analysis/local-comparison.mjs';
test('synthetic inputs connect to existing factorial and short matchers',()=>{const {packet,daily,m2}=sampleComparisonInput();const p=prepareLocalComparison(packet,daily,m2,{consent:true});const r=runLocalComparison(p,{window:5,horizon:5,thresholdPct:5});assert.ok(p.coverage.total.bothAvailable>2000);assert.ok(r.factorial.candidateCount>0);assert.ok(r.short);assert.equal(r.modelEligible,false);});
test('permissions and mixed definition regimes rejected',()=>{const {packet,daily,m2}=sampleComparisonInput();assert.throws(()=>prepareLocalComparison(packet,daily,m2));assert.throws(()=>prepareLocalComparison(packet,daily,[...m2,{...m2[0],documentDate:'2026-08-01'}],{consent:true}));});

import {evaluateLocalBundle} from '../src/analysis/local-factorial-review.mjs';
import {buildLocalMarketSnapshot} from '../src/analysis/local-market-snapshot.mjs';
import {BUNDLE_FORMAT} from '../src/analysis/local-research-bundle.mjs';

test('23-84 only prepared inputs reach the comparison and nested features stay fixed',()=>{
 const {packet,daily,m2}=sampleComparisonInput();
 const p=prepareLocalComparison(packet,daily,m2,{consent:true});
 const before=runLocalComparison(p);
 assert.throws(()=>runLocalComparison({...p,approved:true}),/원자료/);
 assert.throws(()=>runLocalComparison(structuredClone(p)),/원자료/);
 const last=p.features.at(-1);
 assert.throws(()=>{last.gap[120]=999},TypeError);
 assert.throws(()=>{last.close=999},TypeError);
 assert.throws(()=>p.features.reverse(),TypeError);
 assert.deepEqual(runLocalComparison(p),before);
 assert.equal(before.factorial.modelEligible,false);
 assert.equal(before.factorial.actualAlertsEnabled,false);
});

test('23-84 approval claims cannot replace the fixed research configuration',()=>{
 const b={format:BUNDLE_FORMAT,regime:'pre_break',...sampleComparisonInput()};
 const prepare=options=>prepareLocalComparison(b.packet,b.daily,b.m2,options);
 const p=prepare({consent:true});
 for(const claim of [{hypothesis:'unverified'},{approved:true},{revoked:true},
                     {version:'changed'},{weights:{A:[0,1,0]}},{role:'admin'}]){
  const opts={consent:true,...claim};
  assert.throws(()=>prepare(opts),/고정 연구/);
  assert.throws(()=>runLocalComparison(p,claim),/고정 연구/);
  assert.throws(()=>evaluateLocalBundle(b,opts),/고정 연구/);
  assert.throws(()=>buildLocalMarketSnapshot(b,opts),/고정 연구/);
 }
 assert.throws(()=>prepare(Object.create({consent:true})),/고정 연구/);
 assert.throws(()=>prepare({get consent(){throw Error('unexpected getter')}}),/고정 연구/);
});
