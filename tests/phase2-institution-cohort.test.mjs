import test from 'node:test';import assert from 'node:assert/strict';
import {compareInstitutionCohort} from '../src/analysis/phase2-institution-model-comparison.mjs';
const h='a'.repeat(64),day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
function fixture(){
 const forecasts=[],observations=[],records=[];
 for(const [j,i] of [1,14].entries()){
  const baseDate=day(i),targetDate=day(i+10),issuedAt=baseDate+'T22:00:00Z';
  for(const modelId of ['A','B'])forecasts.push({seriesId:modelId+i,version:1,revisionOf:null,ticker:'NDX',modelId,modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough:baseDate+'T21:00:00Z',points:[{date:targetDate,value:modelId==='A'?[110,102][j]:[103,95][j]}]});
  observations.push({ticker:'NDX',date:baseDate,close:100,availableAt:baseDate+'T21:00:00Z',sourceRef:'fixture'},{ticker:'NDX',date:targetDate,close:[105,96][j],availableAt:targetDate+'T21:00:00Z',sourceRef:'fixture'});
  records.push({id:'i'+i,groupId:'g',institution:'Fixture',ticker:'NDX',publishedAt:baseDate+'T21:30:00Z',target:targetDate,precision:'day',scenario:'base',unit:'index_points',value:[103,100][j],baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'Fixture'});
 }
 return [{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts,observations},{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records}];
}
const opts={consent:true,asOf:'2024-02-01T00:00:00Z',ticker:'NDX',mode:'declared-issued',models:['A','B'],version:'first',scenario:'base',maxAgeDays:0,groupId:'g',institutionName:'Fixture',horizonDays:10,from:'2024-01-01',to:'2024-01-31'};
const run=(p=fixture(),o=opts)=>compareInstitutionCohort(...p,o);
test('same two windows for all models and institution, normalized errors and coverage',()=>{const r=run();assert.equal(r.n,2);assert.equal(r.metrics[0].modelMaePctPoints,5.5);assert.equal(r.metrics[1].modelMaePctPoints,1.5);assert.equal(r.metrics[0].institutionMaePctPoints,3);assert.equal(r.metrics[1].improvementPctPoints,1.5);assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.aggregateRankingAllowed,false);});
test('missing model and institution statement remove window for everyone',()=>{let p=fixture();p[0].forecasts.pop();assert.deepEqual(run(p).audit.map(a=>a.status),['paired','missing-model']);p=fixture();p[1].records.pop();assert.deepEqual(run(p).audit.map(a=>a.status),['paired','unpaired']);});
test('different cutoffs and late recording excluded',()=>{const p=fixture();p[0].forecasts[1].issuedAt=day(1)+'T23:00:00Z';p[0].forecasts[1].recordedAt=p[0].forecasts[1].issuedAt;p[0].forecasts[2].recordedAt=day(15)+'T01:00:00Z';assert.deepEqual(run(p).audit.map(a=>a.status),['different-cutoff','late-recording']);});
test('mixed model configuration suppresses aggregate, other model unchanged',()=>{const p=fixture();p[0].forecasts[2].modelVersion='v2';const r=run(p);assert.equal(r.metrics[0].modelMaePctPoints,null);assert.equal(r.metrics[1].modelMaePctPoints,1.5);assert.deepEqual(r.mixedConfigurations,['A']);});
test('unmatched earlier candidate reserves window before outcome selection',()=>{const p=fixture();const f=p[0].forecasts[0],baseDate=day(3),targetDate=day(13);p[0].forecasts.push({...f,seriesId:'overlap',baseDate,targetDate,issuedAt:baseDate+'T22:00:00Z',recordedAt:baseDate+'T22:00:00Z',inputAvailableThrough:baseDate+'T21:00:00Z',points:[{date:targetDate,value:100}]});p[0].forecasts.splice(1,1);const r=run(p);assert.deepEqual(r.audit.map(a=>a.status),['missing-model','overlap','paired']);});
test('target period and horizon independent; simulation and all versions not pooled',()=>{assert.equal(run(fixture(),{...opts,from:'2024-01-20'}).n,1);assert.equal(run(fixture(),{...opts,horizonDays:20}).n,0);assert.throws(()=>run(fixture(),{...opts,mode:'historical-simulation'}));assert.throws(()=>run(fixture(),{...opts,version:'all'}));});
