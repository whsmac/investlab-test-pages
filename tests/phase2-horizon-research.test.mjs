import test from 'node:test';import assert from 'node:assert/strict';
import {buildLongScenario,SCENARIOS} from '../src/analysis/phase2-long-scenarios.mjs';
import {captureHorizonResearch,compareHorizonResearch,compareStructuralHorizonResearch,horizonRole} from '../src/analysis/phase2-horizon-research.mjs';
const make=(months=3,ticker='NDX',baseDate='2024-01-31',returns=[10,0,-10])=>buildLongScenario({ticker,baseDate,months,indexLevel:100,assumptions:SCENARIOS.map((scenario,i)=>({scenario,indexReturnPct:returns[i],assetReturnPct:99-i})),portfolio:{total:1000,cash:100,targetCashPct:30}});
const blank={risk:'unknown',judgment:'',industry:'',environment:'',source:''},capture=(r,d=blank)=>captureHorizonResearch(r,d,{consent:true});
test('five horizons distinctly classified; leap and month end target dates',()=>{assert.deepEqual([3,6,12,24,36].map(horizonRole),['market','market','market','structural','structural']);assert.equal(capture(make(3)).targetDate,'2024-04-30');assert.throws(()=>horizonRole(1));});
test('capture only index assumptions, missing versus zero, no private allocation or actual prediction',()=>{const r=capture(make(3,'NDX','2024-01-31',[10,0,null]));assert.deepEqual(r.returns,[10,0,null]);for(const k of ['portfolio','rows','indexLevel','assetReturnPct'])assert.equal(Object.hasOwn(r,k),false);assert.equal(r.sourceVerified,false);assert.equal(r.modelEligible,false);assert.equal(r.probability,null);});
test('risk declaration with judgment and source; unknown without sources; no fake actual risk',()=>{assert.throws(()=>capture(make(),{...blank,risk:'watch'}));assert.throws(()=>capture(make(),{...blank,risk:'watch',judgment:'합성 근거'}));const r=capture(make(),{...blank,risk:'watch',judgment:'합성 판단',source:'연구 가정'});assert.equal(r.risk,'watch');assert.equal(r.sourceVerified,false);assert.throws(()=>capture(make(),{...blank,industry:'구조 가설'}));});
test('structural scenarios support independent industry and environment hypotheses, not risk signals',()=>{const r=capture(make(24,'NDX','2024-01-31',[null,null,null]),{...blank,industry:'산업 가정',environment:'투자환경 가정'});assert.equal(r.industry,'산업 가정');assert.equal(r.environment,'투자환경 가정');assert.deepEqual(r.returns,[null,null,null]);assert.throws(()=>capture(make(36),{...blank,risk:'warning',judgment:'위험',source:'가정'}));});
test('same-index and date comparison, missing slots, duplicates/wrong dates rejected',()=>{const c={ticker:'NDX',baseDate:'2024-01-31'},a=capture(make()),b=capture(make(36));const rows=compareHorizonResearch(c,[b,a]);assert.deepEqual(rows.map(x=>x.months),[3,6,12,24,36]);assert.deepEqual(rows.map(x=>x.record!==null),[true,false,false,false,true]);assert.throws(()=>compareHorizonResearch(c,[a,a]));assert.throws(()=>compareHorizonResearch(c,[capture(make(6,'SPX'))]));assert.throws(()=>compareHorizonResearch(c,[capture(make(6,'NDX','2024-02-01'))]));});
test('strict consent, empty/oversized/incorrect input fails closed; no mutation',()=>{assert.throws(()=>captureHorizonResearch(make(),blank));assert.throws(()=>capture(make(3,'NDX','2024-01-31',[null,null,null])));assert.throws(()=>capture(make(),{...blank,source:'x'.repeat(601)}));assert.throws(()=>capture({...make(),modelEligible:true}));const x=make(),before=JSON.stringify(x);capture(x);assert.equal(JSON.stringify(x),before);});

test('816 paired structural scenario conditions and separate cumulative horizon assumptions',()=>{
 const conditions=SCENARIOS.map(scenario=>({scenario,industry:scenario==='base'?'2년 산업 조건':'',environment:scenario==='base'?'2년 환경 조건':'',reviewTrigger:scenario==='base'?'2년 재검토':''}));
 const a=captureHorizonResearch(make(24,'NDX','2024-01-31',[10,5,null]),blank,{consent:true,structuralConditions:conditions});
 const b=captureHorizonResearch(make(36,'NDX','2024-01-31',[15,12,-5]),{...blank,source:'로컬 가상 근거'},{consent:true,structuralConditions:conditions.map(x=>({...x,industry:x.industry?'3년 산업 조건':''}))});
 assert.equal(a.conditions[1].industry,'2년 산업 조건');assert.equal(b.conditions[1].industry,'3년 산업 조건');assert.ok(Object.isFrozen(a.conditions[1]));
 const r=compareStructuralHorizonResearch({ticker:'NDX',baseDate:'2024-01-31'},[a,b]);assert.equal(r.rows[1].differencePctPoints,7);assert.equal(r.rows[2].differencePctPoints,null);assert.equal(r.rows[1].two.environment,'2년 환경 조건');assert.equal(r.rows[1].three.source,'로컬 가상 근거');assert.equal(r.rows[0].three.industry,null);assert.equal(r.interpretation,'different-cumulative-horizon-assumptions-not-incremental-return');assert.equal(r.modelEligible,false);assert.equal(r.probability,null);
 const partial=compareStructuralHorizonResearch({ticker:'NDX',baseDate:'2024-01-31'},[a]);assert.equal(partial.rows[1].three.recorded,false);assert.equal(partial.rows[1].differencePctPoints,null);
 assert.throws(()=>captureHorizonResearch(make(3),blank,{consent:true,structuralConditions:conditions}));assert.throws(()=>captureHorizonResearch(make(24),blank,{consent:true,structuralConditions:conditions.slice().reverse()}));assert.throws(()=>captureHorizonResearch(make(24),blank,{consent:true,structuralConditions:conditions.map(x=>({...x,industry:'x'.repeat(601)}))}));assert.equal(captureHorizonResearch(make(24,'NDX','2024-01-31',[null,null,null]),blank,{consent:true,structuralConditions:conditions}).conditions[1].reviewTrigger,'2년 재검토');
});

import {structuralComparison,changedStructuralRecord} from '../src/analysis/phase2-horizon-research.mjs';
test('22-5 independent annual equivalents, zero, total decline and no inferred third year',()=>{
 const a=capture(make(24,'NDX','2024-01-31',[21,0,-100])),b=capture(make(36,'NDX','2024-01-31',[33.1,null,-100]));
 const r=structuralComparison(a,[a,b]);
 assert.ok(Math.abs(r.rows[0].annualGap)<1e-9);assert.equal(r.rows[1].periods[0].annualPct,0);
 assert.equal(r.rows[1].annualGap,null);assert.equal(r.rows[2].periods[1].annualPct,-100);
 assert.equal(r.forecastPath,null);assert.equal(r.modelEligible,false);
});
test('22-5 prior changes compare only exact context and same horizon, explicit zero differs from missing',()=>{
 const a=capture(make(24)),b=capture(make(24,'NDX','2024-01-31',[10,null,-10]),{...blank,industry:'revised'});
 const c=capture(make(36));assert.equal(changedStructuralRecord(a,a),false);
 assert.equal(changedStructuralRecord(a,b),true);assert.equal(changedStructuralRecord(a,c),false);
 const r=structuralComparison(b,[b,c],[a]);
 assert.deepEqual(r.rows[1].periods[0].revisions,[{key:'returnPct',from:0,to:null}]);
 assert.equal(r.common[0].changes[0].key,'industry');
 assert.throws(()=>structuralComparison(b,[b],[capture(make(24,'SPX'))]));
});

import {marketHorizonComparison} from '../src/analysis/phase2-horizon-research.mjs';
test('22-4 market gaps and zero spreads retain independent dates and judgments',()=>{
 for(const ticker of ['NDX','SPX']){
  const a=capture(make(3,ticker,'2024-01-31',[0,0,0]),{...blank,risk:'severe',source:'fixture',judgment:'risk'});
  const b=capture(make(12,ticker,'2024-01-31',[7,0,null]));
  const rows=marketHorizonComparison(a,[b,capture(make(24,ticker)),a]);
  assert.deepEqual(rows.map(r=>r.spread),[0,null,null]);
  assert.deepEqual(rows.map(r=>r.targetDate),['2024-04-30','2024-07-31','2025-01-31']);
  assert.deepEqual(rows[0].missing,[]);assert.equal(rows[1].record,null);
  assert.deepEqual(rows[2].missing,['pessimistic','risk','judgment','source']);
  assert.throws(()=>marketHorizonComparison(a,[a,capture(make(6,ticker,'2024-02-01'))]));
 }
});
