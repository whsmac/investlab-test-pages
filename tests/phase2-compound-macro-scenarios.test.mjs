import test from 'node:test';import assert from 'node:assert/strict';
import {reviewCompoundMacroScenarios as review} from '../src/analysis/phase2-compound-macro-scenarios.mjs';
const specs=[['labor-productivity','US-national','output-per-hour-index',[100,101,103]],['core-cpi','US-national','SA-quarter-average-price-index',[100,104,106]],['core-pce','US-national','SA-quarter-average-price-index',[100,104,106]],['ai-processing-price','AI','constant-quality-nominal-price',[10,9,8]],['ai-capex','AI','nominal-usd',[100,110,120]],['ai-demand','AI','constant-definition-task-count',[100,110,105]],['unemployment','US-national','SA-quarter-average-percent',[4,4,5]],['hy-oas','US-credit-market','basis-points',[300,300,400]],['policy-rate','US-national','quarter-end-upper-target-bp',[500,500,475]],['ai-growth-expectation','AI','fixed-horizon-expected-growth-percent',[30,25,20]]];
const quarters=['2024-Q1','2024-Q2','2024-Q3'],times=['2024-04-15T00:00:00Z','2024-07-15T00:00:00Z','2024-10-15T00:00:00Z'];
function packet(){return {format:'INVESTLAB_COMPOUND_MACRO_SCENARIOS_LOCAL_V1',classification:'synthetic',design:{ticker:'NDX',baseDate:'2024-10-31',aiScopeId:'AI',windows:quarters.slice(1).map((quarter,i)=>({quarter,anchorAt:times[i+1]}))},series:specs.map(([role,scopeId,unit])=>({id:role,role,scopeId,unit,definitionId:'v1',providerId:'fixture',aggregationId:'quarter-v1'})),records:specs.flatMap(([role,,,values])=>quarters.map((quarter,i)=>({id:role+i,seriesId:role,quarter,kind:role==='ai-growth-expectation'?'expectation':'observed',publishedAt:times[i],availableAt:times[i],value:values[i],sourceUrl:'https://example.org/'+role,sourceVersion:'v1'})))}}
const run=(p=packet())=>review(p,{consent:true,asOf:'2024-10-31T00:00:00Z'});
test('nonexclusive patterns, separate policy context and all five existing horizons',()=>{const x=run();assert.equal(x.commonCount,1);assert.equal(x.multiplePatternsCount,1);assert.deepEqual(x.audit[1].scenarios.map(s=>s.status),['pattern-present','other-observed-pattern','pattern-present','pattern-present']);assert.equal(x.audit[1].policyContext,'down');assert.deepEqual(x.horizons.map(h=>h.months),[3,6,12,24,36]);assert.equal(x.horizons[1].targetDate,'2025-04-30');assert.ok(x.horizons.every(h=>h.probability===null&&h.indexTarget===null));assert.equal(x.modelEligible,false)});
test('forecast cannot substitute and later revision cannot leak',()=>{const p=packet(),before=run(p).audit[1];const r=p.records.find(x=>x.id==='hy-oas2');p.records.push({...r,id:'forecast',kind:'forecast',value:999},{...r,id:'revision',publishedAt:'2024-10-16T00:00:00Z',availableAt:'2024-10-16T00:00:00Z',value:999});const x=run(p);assert.deepEqual(x.audit[1],before);assert.equal(x.forecastExcludedCount,1)});
test('missing and ambiguous data excluded, not interpreted as neutral',()=>{const p=packet();p.records.find(r=>r.id==='hy-oas2').value=null;const x=run(p);assert.equal(x.commonCount,0);assert.equal(x.audit[1].scenarios[2].status,'unavailable');assert.equal(x.audit[1].scenarios[0].status,'pattern-present');const q=packet();q.records.push({...q.records.find(r=>r.id==='ai-demand2'),id:'dup'});assert.equal(run(q).audit[1].scenarios[3].status,'unavailable')});
test('persistent inflation pattern distinct from growth expectation decline',()=>{const p=packet();for(const r of p.records){if(['core-cpi2','core-pce2'].includes(r.id))r.value=110;if(r.id==='ai-demand2')r.value=120}const x=run(p);assert.equal(x.audit[1].scenarios[1].status,'pattern-present');assert.equal(x.audit[1].scenarios[3].status,'other-observed-pattern')});
test('reject wrong scope, unit, actual expectation substitution, anchor or consent',()=>{for(const m of [p=>p.series[3].scopeId='other',p=>p.series[7].unit='percent',p=>p.records.find(r=>r.id==='ai-growth-expectation2').kind='observed',p=>p.design.baseDate='2024-10-30']){const p=packet();m(p);assert.throws(()=>run(p))}assert.throws(()=>review(packet(),{asOf:'2024-10-31T00:00:00Z'}))});

test('joint deterioration distinguishes previous credit, labor, both and neither',()=>{
 for(const [hy,job,state] of [[310,4,'credit-first'],[300,4.5,'labor-first'],[310,4.5,'continuing'],[300,4,'together']]){
  const p=packet();
  p.records.find(x=>x.id==='hy-oas1').value=hy;
  p.records.find(x=>x.id==='unemployment1').value=job;
  const h=run(p).creditEmployment;
  assert.equal(h.rows[1].state,state);
  assert.equal(h.rows[1].run,state==='continuing'?2:1);
  assert.equal(h.comparableStarts,state==='continuing'?0:1);
  assert.equal(h.concurrentStability,1);assert.equal(h.commonJoint,1);
 }
});
test('revised shared observation blocks ordering; a later revision leaves the sequence unchanged',()=>{
 const p=packet(),before=run(p).creditEmployment;
 const r={...p.records.find(x=>x.id==='hy-oas1'),id:'updated',value:350,publishedAt:times[2],availableAt:'2024-10-15T00:00:01Z'};
 p.records.push(r);assert.deepEqual(run(p).creditEmployment,before);
 r.availableAt=times[2];
 const h=run(p).creditEmployment;
 assert.equal(h.rows[1].state,'revised');assert.equal(h.rows[1].spreadBp,50);
 assert.equal(h.comparableStarts,0);assert.deepEqual(h.rows[0],before.rows[0]);
});
test('missing context cannot erase a valid pair or turn unknown into a negative',()=>{
 const p=packet();
 p.records.find(x=>x.id==='core-cpi2').value=null;
 p.records.find(x=>x.id==='unemployment0').value=null;
 const h=run(p).creditEmployment;
 assert.equal(h.jointCount,1);assert.equal(h.commonJoint,0);assert.equal(h.stabilityUnknown,1);
 assert.equal(h.rows[0].run,null);assert.equal(h.rows[1].state,'prior-missing');
 p.design.windows[0]={quarter:'2024-Q1',anchorAt:times[0]};
 assert.equal(run(p).creditEmployment.rows[1].state,'gap');
});
test('future anchors are absent from quarterly sequence',()=>{
 const p=packet();p.design.windows.push({quarter:'2024-Q4',anchorAt:'2025-01-03T00:00:00Z'});
 assert.deepEqual(run(p).creditEmployment,run().creditEmployment);
});
import {scenarioTransitions} from '../src/analysis/phase2-compound-macro-scenarios.mjs';
test('scenario transitions do not bridge unknown quarters or count initial visibility as entry',()=>{
 const r=run(),id=r.audit[0].scenarios[0].id;
 const audit=['other-observed-pattern','pattern-present','unavailable','pattern-present','other-observed-pattern'].map((status,i)=>({
  quarter:['2023-Q4','2024-Q1','2024-Q2','2024-Q3','2025-Q1'][i],scenarios:[{id,status}]
 }));
 const [x]=scenarioTransitions({audit});
 assert.deepEqual(x.entered,['2024-Q1']);
 assert.deepEqual(x.left,[]);
 assert.equal(x.unknown.length,4);
 audit[4].quarter='2024-Q4';
 assert.deepEqual(scenarioTransitions({audit})[0].left,['2024-Q4']);
});
