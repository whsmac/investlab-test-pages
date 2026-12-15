import test from 'node:test';
import assert from 'node:assert/strict';
import {RISK_DOMAINS,CORE_INDICATORS,coreIndicatorCoverage} from '../src/analysis/phase2-core-indicators.mjs';
import {RESEARCH_MODEL_DEFINITIONS,researchModelDefinition,researchModelTopics} from '../src/analysis/phase2-model-definitions.mjs';
const cutoff='2026-12-13T00:00:00Z';
const obs={seriesId:'I01',observationDate:'2026-10-31',sourceId:'fixture',versionId:'v1',value:100,publishedAt:'2026-11-10T00:00:00Z',availableAt:'2026-11-10T00:00:00Z',evidenceRef:'fixture-1',firstAvailableVerified:true};
test('approved domain allocations and unique IDs',()=>{
 assert.equal(RISK_DOMAINS.length,16);assert.equal(CORE_INDICATORS.length,40);
 assert.equal(new Set(CORE_INDICATORS.map(x=>x.id)).size,40);
 assert.deepEqual(RISK_DOMAINS.map(d=>CORE_INDICATORS.filter(i=>i.domainId===d.id).length),[5,4,3,3,2,3,2,2,2,3,2,2,2,1,3,1]);
});
test('original source and publication cadence preserved',()=>{
 assert.equal(CORE_INDICATORS[0].source,'FRED · M2SL');
 assert.equal(CORE_INDICATORS[27].frequency,'일간 관측·주간 발표');
 assert.equal(CORE_INDICATORS[39].label,'지정학적 위험지수');
});
test('empty inputs show all 40 missing, never normal risk',()=>{
 const r=coreIndicatorCoverage([],cutoff);
 assert.equal(r.indicators.filter(i=>i.status==='unavailable').length,40);
 assert.ok(r.domains.every(d=>d.riskScore===null&&d.unavailable===d.expected));
 assert.equal(r.modelEligible,false);
});
test('verified vintage coverage, future revision and other series excluded',()=>{
 const r=coreIndicatorCoverage([obs,{...obs,versionId:'v2',availableAt:'2026-12-14T00:00:00Z'},{...obs,seriesId:'unknown'}],cutoff);
 assert.equal(r.indicators[0].observationCount,1);assert.equal(r.indicators[0].status,'available-for-review');
 assert.equal(r.excluded['future-availability'],1);assert.equal(r.outOfRegistry,1);
 assert.equal(r.domains[0].availableForReview,1);assert.equal(r.domains[0].unavailable,4);
});
test('descriptive/unverified vintage cannot count as available',()=>{
 const r=coreIndicatorCoverage([{...obs,firstAvailableVerified:false}],cutoff);
 assert.equal(r.indicators[0].status,'unavailable');assert.equal(r.excluded['unverified-availability'],1);
});
test('multiple latest sources not counted as independent or selected automatically',()=>{
 const r=coreIndicatorCoverage([obs,{...obs,sourceId:'other'}],cutoff);
 assert.equal(r.indicators[0].status,'multiple-source-review');assert.equal(r.domains[0].availableForReview,0);
 assert.equal(r.domains[0].multipleSourceReview,1);
});
test('approved six initial profiles, distinct from retrospective benchmark versions',()=>{
 assert.equal(RESEARCH_MODEL_DEFINITIONS.length,6);
 assert.deepEqual(RESEARCH_MODEL_DEFINITIONS.map(x=>Object.values(x.weights)),[[100,0,0,0],[75,25,0,0],[75,0,25,0],[50,25,25,0],[60,0,0,40],[40,20,15,25]]);
 assert.ok(RESEARCH_MODEL_DEFINITIONS.every(x=>Object.values(x.weights).reduce((a,b)=>a+b,0)===100&&!x.modelEligible&&!x.performanceVerified&&!x.implementationVerified));
 assert.equal(researchModelDefinition('v3'),null);
});
test('registries immutable',()=>{
 assert.ok(Object.isFrozen(CORE_INDICATORS)&&Object.isFrozen(CORE_INDICATORS[0])&&Object.isFrozen(RESEARCH_MODEL_DEFINITIONS[0].weights));
});

test('latest known missing or conflicting observation cannot masquerade as current coverage',()=>{
 const older={...obs,observationDate:'2026-09-30'};
 const missing=coreIndicatorCoverage([older,{...obs,value:null}],cutoff).indicators[0];
 assert.equal(missing.status,'unavailable');assert.equal(missing.latestObservationDate,'2026-09-30');
 assert.equal(missing.latestKnownObservationDate,'2026-10-31');assert.deepEqual(missing.latestQualityReasons,['missing-value']);
 const conflicting=coreIndicatorCoverage([older,obs,{...obs,value:101}],cutoff).indicators[0];
 assert.equal(conflicting.status,'unavailable');assert.deepEqual(conflicting.latestQualityReasons,['conflicting-version']);
 const multi=coreIndicatorCoverage([obs,{...obs,sourceId:'other',value:null}],cutoff).indicators[0];
 assert.equal(multi.status,'multiple-source-review');
});
import './phase2-core-series-quality.test.mjs';

test('24-1 six existing Korean registry names and explicit initial version, without aliases or engine claims',()=>{assert.deepEqual(RESEARCH_MODEL_DEFINITIONS.map(d=>[d.id,d.label]),[["A","기술적 분석"],["B","거시경제 결합"],["C","파동 분석 결합"],["D","종합 분석"],["E","파생상품 수급 결합"],["F","종합 확장 분석"]]);for(const d of RESEARCH_MODEL_DEFINITIONS){assert.equal(researchModelDefinition(d.id),d);assert.equal(d.definitionVersion,'approved-initial-20261213');assert.equal(d.implementationVerified,false);assert.equal(d.performanceVerified,false);assert.equal(d.modelEligible,false);}for(const id of ['G','v3','a',''])assert.equal(researchModelDefinition(id),null);});

test('24-2 only approved nonzero research components and representative topics, not actual feature manifest',()=>{for(const d of RESEARCH_MODEL_DEFINITIONS){const r=researchModelTopics(d.id);assert.deepEqual(r.components.map(c=>c.key),Object.keys(d.weights).filter(k=>d.weights[k]>0));assert.equal(r.components.reduce((n,c)=>n+c.weight,0),100);assert.equal(r.actualFeatureManifestVerified,false);assert.equal(r.modelEligible,false);}assert.match(researchModelTopics('E').components[1].examples,/GEX \(추정\)/);assert.equal(researchModelTopics('v3'),null);});
