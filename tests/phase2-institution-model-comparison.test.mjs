import test from 'node:test';import assert from 'node:assert/strict';
import {compareInstitutionForecasts} from '../src/analysis/phase2-institution-model-comparison.mjs';
const h='a'.repeat(64),baseDate='2024-01-02',targetDate='2024-01-12',issuedAt=baseDate+'T22:00:00Z';
const f={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough:baseDate+'T21:00:00Z',points:[{date:targetDate,value:110}]};
const forecast=()=>({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[f],observations:[{ticker:'NDX',date:baseDate,close:100,availableAt:baseDate+'T21:00:00Z',sourceRef:'fixture'},{ticker:'NDX',date:targetDate,close:105,availableAt:targetDate+'T21:00:00Z',sourceRef:'fixture'}]});
const x={id:'i1',groupId:'g',institution:'Fixture',ticker:'NDX',publishedAt:baseDate+'T21:30:00Z',target:targetDate,precision:'day',scenario:'base',unit:'index_points',value:103,baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'Fixture'};
const packet=(records=[x])=>({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records});
const opt={consent:true,asOf:'2024-02-01T00:00:00Z',ticker:'NDX',mode:'declared-issued',baseDate,targetDate,models:['A'],version:'first',scenario:'base',maxAgeDays:0};
test('matched local target compares errors and direction; no ranking or verified pairs',()=>{const r=compareInstitutionForecasts(forecast(),packet(),opt),a=r.rows[0];assert.equal(a.modelErrorPctPoints,5);assert.equal(a.institutionErrorPctPoints,-2);assert.equal(a.absoluteErrorDifferencePctPoints,-3);assert.equal(a.modelDirectionMatch,true);assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.aggregateRankingAllowed,false);});
test('future revision excluded, latest prior selected and same-time ambiguity not resolved',()=>{const late={...x,id:'i2',publishedAt:baseDate+'T23:00:00Z',value:105};assert.equal(compareInstitutionForecasts(forecast(),packet([x,late]),opt).rows[0].recordId,'i1');assert.equal(compareInstitutionForecasts(forecast(),packet([x,{...x,id:'i2'}]),opt).audit[0].status,'ambiguous-latest');});
test('stale and imprecise targets excluded; date tolerance explicit',()=>{const old={...x,publishedAt:'2024-01-01T22:00:00Z'};assert.equal(compareInstitutionForecasts(forecast(),packet([old]),opt).audit[0].status,'stale');assert.equal(compareInstitutionForecasts(forecast(),packet([old]),{...opt,maxAgeDays:7}).rows.length,1);const r=compareInstitutionForecasts(forecast(),packet([{...x,target:'2024-01',precision:'month'}]),opt);assert.equal(r.rows.length,0);assert.equal(r.unresolvedPrecisionCount,1);});
test('returns converted only with matching available baseline; qualitative revision blocks earlier numeric',()=>{let a={...x,unit:'return_pct',value:3,baseDate,baseValue:100};assert.equal(compareInstitutionForecasts(forecast(),packet([a]),opt).rows[0].institutionPrediction,103);assert.equal(compareInstitutionForecasts(forecast(),packet([{...a,baseValue:101}]),opt).audit[0].status,'unsupported-unit-or-baseline');assert.equal(compareInstitutionForecasts(forecast(),packet([x,{...x,id:'i2',publishedAt:baseDate+'T21:45:00Z',unit:'qualitative',value:'up'}]),opt).rows.length,0);});
test('simulation, late recorded model, missing outcome and duplicate model excluded',()=>{let p=forecast();p.forecasts=[{...f,mode:'historical-simulation'}];assert.equal(compareInstitutionForecasts(p,packet(),{...opt,mode:'historical-simulation'}).audit[0].status,'simulation-excluded');p=forecast();p.forecasts=[{...f,recordedAt:'2024-01-13T00:00:00Z'}];assert.equal(compareInstitutionForecasts(p,packet(),opt).rows.length,0);p=forecast();p.observations.pop();assert.equal(compareInstitutionForecasts(p,packet(),opt).rows.length,0);p=forecast();p.forecasts.push({...f,seriesId:'duplicate'});assert.equal(compareInstitutionForecasts(p,packet(),opt).audit[0].status,'duplicate-model');});

test('single comparison keeps the selected issue and excludes future institutions from coverage',()=>{
 const future={...x,id:'future',groupId:'future',publishedAt:'2024-02-01T00:00:00.001Z',precision:'month',target:'2024-03'};
 const earlier={...x,id:'old',publishedAt:f.inputAvailableThrough};
 const a=compareInstitutionForecasts(forecast(),packet([future,x,earlier]),opt);
 assert.deepEqual(a,compareInstitutionForecasts(forecast(),packet([x,earlier]),opt));
 assert.equal(a.rows[0].recordId,x.id);assert.equal(a.rows[0].timing,'lateStatement');
 assert.equal(a.inputTiming.included,0);
});
test('per model input cutoff, record delay and overlap use absolute time',()=>{
 for(const late of [true,false])for(const delayed of [true,false]){
  const p=forecast();
  p.forecasts=[{...f,recordedAt:delayed?baseDate+'T22:00:00.001Z':'2024-01-03T07:00:00+09:00'}];
  const stated={...x,publishedAt:late?'2024-01-03T06:00:00.001+09:00':'2024-01-03T06:00:00+09:00'};
  const a=compareInstitutionForecasts(p,packet([stated]),opt);
  const key=late?(delayed?'both':'lateStatement'):(delayed?'delayedRecord':'included');
  assert.equal(a.inputTiming[key],1);assert.equal(a.rows[0].timing,key);
  assert.equal(Object.values(a.inputTiming).reduce((x,y)=>x+y,0),1);
  assert.equal(a.rows[0].absoluteErrorDifferencePctPoints,-3);
 }
});

const atInput={...x,id:'earlier',publishedAt:f.inputAvailableThrough,value:90};
const compareRevision=(records,options=opt)=>compareInstitutionForecasts(forecast(),packet(records),options).rows[0];
test('post-input diagnostic retains selected issue, prior at exact cutoff and strict timing exclusion',()=>{
 const middle={...x,id:'middle',publishedAt:baseDate+'T21:10:00Z',value:100};
 const a=compareRevision([x,middle,atInput]);
 assert.equal(a.recordId,x.id);assert.equal(a.timing,'lateStatement');
 assert.deepEqual(a.revision,{status:'compared',publishedAt:atInput.publishedAt,recordId:'earlier',
  before:90,after:103,gain:13,reversed:true,afterCutoffCount:2});
 assert.equal(compareRevision([atInput]).revision,null);
 assert.equal(compareRevision([x,{...atInput,value:110}]).revision.reversed,false);
});
test('no fallback through a conflicting, stale, missing or incomparable pre-cutoff announcement',()=>{
 for(const [prior,status] of [[[],'missing'],[[atInput,{...atInput,id:'duplicate'}],'ambiguous'],
  [[{...atInput,publishedAt:'2024-01-01T21:00:00Z'}],'stale'],[[{...atInput,scenarioCondition:'other'}],'scope']]){
  const a=compareRevision([...prior,x]);
  assert.deepEqual(a.revision,{status});assert.equal(a.recordId,x.id);
 }
});
test('percentage revisions require the same available base, and widening errors remain negative',()=>{
 const prior={...atInput,unit:'return_pct',baseDate,baseValue:100,value:5};
 const current={...x,unit:'return_pct',baseDate,baseValue:100,value:-5};
 const a=compareRevision([prior,current]);
 assert.equal(a.revision.gain,-10);assert.equal(a.revision.reversed,true);
 assert.equal(compareRevision([{...prior,baseValue:110},current]).revision.status,'baseline');
 assert.equal(compareRevision([{...prior,publishedAt:baseDate+'T20:59:59Z'},current]).revision.status,'baseline');
});
