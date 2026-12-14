import test from 'node:test';import assert from 'node:assert/strict';
import {makeForecastCase,readForecastCase,appendForecastCase} from '../src/analysis/forecast-knowledge-case.mjs';
import {exportBackup,restoreBackup} from '../src/analysis/knowledge-backup.mjs';
const h='a'.repeat(64),baseDate='2024-01-02',targetDate='2024-01-12',issuedAt=baseDate+'T22:00:00Z',inputAvailableThrough=baseDate+'T21:00:00Z',now='2024-02-01T00:00:00.000Z';
const f={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough,points:[{date:targetDate,value:110}]};
const fixture=()=>structuredClone({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[f],observations:[{ticker:'NDX',date:baseDate,close:100,availableAt:inputAvailableThrough,sourceRef:'fixture'},{ticker:'NDX',date:targetDate,close:105,availableAt:targetDate+'T21:00:00Z',sourceRef:'fixture'}]});
const opts={consent:true,asOf:now,seriesId:'a',version:1},make=(p=fixture())=>makeForecastCase(p,opts),add=(records,p,id='case-one')=>appendForecastCase(records,p,{consent:true,id,now});
test('minimal transfer derives directional match and error without claiming verification',()=>{const r=make();assert.equal(r.directionMatch,true);assert.equal(r.errorPoints,5);assert.equal(r.errorPctPoints,5);assert.equal(r.modelEligible,false);assert.equal(r.packet.case.points,undefined);assert.equal(r.packet.case.account,undefined);assert.deepEqual(readForecastCase(r.packet,{asOf:now}),r);});
test('missing or late declared observations and records withheld',()=>{let p=fixture();p.observations.pop();assert.throws(()=>make(p));p=fixture();p.observations[0].availableAt=baseDate+'T21:30:00Z';assert.throws(()=>make(p));p=fixture();p.forecasts[0].recordedAt='2024-01-03T00:00:00Z';assert.throws(()=>make(p));});
test('unknown fields and malformed dates rejected; no implicit import permission',()=>{const p=make().packet;assert.throws(()=>readForecastCase({...p,account:'x'},{asOf:now}));assert.throws(()=>readForecastCase({...p,case:{...p.case,observedClose:0}},{asOf:now}));assert.throws(()=>appendForecastCase([],p,{id:'x',now}));});
test('private draft original, backup roundtrip, duplicate and conflicting data',()=>{const p=make().packet,r=add([],p);assert.equal(r.records[0].visibility,'private_tab');assert.equal(r.records[0].modelEligible,false);const restored=restoreBackup(exportBackup(r.records,{consent:true}),[],{consent:true});assert.equal(add(restored,p,'two').duplicate,true);assert.throws(()=>add(restored,{...p,case:{...p.case,observedClose:106}},'two'));assert.equal(r.records.length,1);});
test('version and simulation remain distinct, direction miss not labeled proven failure',()=>{const p=fixture();p.forecasts.push({...f,version:2,revisionOf:1,issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:targetDate,value:90}]});const a=add([],make(p).packet),r=makeForecastCase(p,{...opts,version:2});assert.equal(r.directionMatch,false);assert.equal(add(a.records,r.packet,'two').records.length,2);p.forecasts.forEach(x=>x.mode='historical-simulation');assert.equal(add(a.records,make(p).packet,'three').records.length,2);});

import {compareInstitutionForecasts} from '../src/analysis/phase2-institution-model-comparison.mjs';
// Residual 56: same explicitly synthetic input, no actual forecast/market-performance claim.
const institutionFixture56=(changes={})=>({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[{
 id:'synthetic-i56',groupId:'synthetic-group',institution:'Synthetic fixture only',ticker:'NDX',
 publishedAt:baseDate+'T21:30:00Z',target:targetDate,precision:'day',scenario:'base',
 unit:'index_points',value:103,baseDate:null,baseValue:null,
 sourceUrl:'https://example.org/synthetic-report',sourceTitle:'Synthetic test fixture',...changes
}]});
const comparison56={consent:true,asOf:now,ticker:'NDX',mode:'declared-issued',baseDate,targetDate,models:['A'],version:'first',scenario:'base',maxAgeDays:0};
test('residual 56 same synthetic forecast and observed target agree between institution comparison and private knowledge case',()=>{
 const p=fixture(),comparison=compareInstitutionForecasts(p,institutionFixture56(),comparison56);
 assert.equal(comparison.rows.length,1);
 const c=make(p),r=comparison.rows[0];
 assert.equal(r.modelErrorPctPoints,c.errorPctPoints);
 assert.equal(r.modelDirectionMatch,c.directionMatch);
 assert.equal(comparison.actualEvaluatedPairs,0);
 assert.equal(comparison.aggregateRankingAllowed,false);
 assert.equal(c.independentlyVerified,false);
 assert.equal(c.modelEligible,false);
 const local=add([],c.packet,'synthetic-case-56');
 assert.equal(local.records[0].visibility,'private_tab');
 assert.equal(local.records[0].modelEligible,false);
 assert.equal(Object.hasOwn(c.packet.case,'account'),false);
 assert.equal(Object.hasOwn(c.packet.case,'holdings'),false);
 assert.equal(Object.hasOwn(c.packet.case,'cash'),false);
 assert.equal(add(local.records,c.packet,'synthetic-duplicate-56').duplicate,true);
});
test('residual 56 missing outcome and future external revision cannot create a verified result or implicit shared entry',()=>{
 const p=fixture();p.observations.pop();
 assert.equal(compareInstitutionForecasts(p,institutionFixture56(),comparison56).rows.length,0);
 assert.throws(()=>make(p));
 const valid=fixture(),late=institutionFixture56({publishedAt:baseDate+'T23:00:00Z'});
 const comparison=compareInstitutionForecasts(valid,late,comparison56);
 assert.equal(comparison.rows.length,0);
 assert.equal(comparison.actualEvaluatedPairs,0);
 const local=make(valid);
 assert.throws(()=>appendForecastCase([],local.packet,{id:'synthetic-no-consent-56',now}));
 assert.equal(local.modelEligible,false);
});
