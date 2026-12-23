import test from 'node:test';import assert from 'node:assert/strict';
import {buildLongHistoryView,reviewLongHistoryForecasts,reviewLongHistoryInstitutions,reviewLongHistoryInstitutionRevisions,reviewLongHistoryInstitutionEvaluations} from '../src/analysis/phase2-long-history.mjs';
import {buildLongScenario} from '../src/analysis/phase2-long-scenarios.mjs';
const rows=[{date:'2023-01-30',close:80},{date:'2023-01-31',close:82},{date:'2024-01-26',close:98},{date:'2024-01-29',close:null},{date:'2024-01-30',close:99},{date:'2024-01-31',close:100},{date:'2024-02-01',close:123}];
const opts={ticker:'NDX',baseDate:'2024-01-31',rows};
const scenario=buildLongScenario({...opts,months:36,indexLevel:100,assumptions:[{scenario:'optimistic',indexReturnPct:30,assetReturnPct:null},{scenario:'base',indexReturnPct:10,assetReturnPct:null},{scenario:'pessimistic',indexReturnPct:-20,assetReturnPct:null}]});
test('default one past year and three future years; cutoff and gaps preserved',()=>{const r=buildLongHistoryView({...opts,scenario});assert.equal(r.start,'2023-01-31');assert.equal(r.end,'2027-01-31');assert.equal(r.first,'2023-01-31');assert.equal(r.last,'2024-01-31');assert.equal(r.observedCount,4);assert.equal(r.anchor.value,100);assert.deepEqual(r.segments.at(-1).map(x=>x.value),[99,100]);assert.deepEqual(r.endpoints.map(x=>Math.round(x.value)),[130,110,80]);assert.equal(r.forecastPath,null);assert.equal(r.modelEligible,false);});
test('no scenario endpoint without matching observed base; no silent anchoring to prior close',()=>{const a=buildLongHistoryView({...opts,scenario:{...scenario,indexLevel:101}});assert.equal(a.scenarioStatus,'base-level-mismatch');assert.deepEqual(a.endpoints,[]);const b=buildLongHistoryView({...opts,rows:rows.filter(r=>r.date!=='2024-01-31'),scenario});assert.equal(b.scenarioStatus,'base-observation-missing');assert.deepEqual(b.endpoints,[]);});
test('past/future ranges and display switches independent of assumptions',()=>{const a=buildLongHistoryView({...opts,scenario,pastYears:2,futureYears:1});assert.equal(a.first,'2023-01-30');assert.equal(a.scenarioStatus,'outside-view');assert.equal(a.endpoints.length,0);const b=buildLongHistoryView({...opts,scenario,showHistory:false,showScenario:false});assert.equal(b.observedCount,4);assert.deepEqual(b.segments,[]);assert.deepEqual(b.endpoints,[]);});
test('reject unsorted data and wrong scenario scope; empty input not a forecast',()=>{assert.throws(()=>buildLongHistoryView({...opts,rows:rows.slice().reverse()}));assert.throws(()=>buildLongHistoryView({...opts,scenario:{...scenario,ticker:'SPX'}}));assert.equal(buildLongHistoryView({...opts,rows:[]}).anchor,null);});

test('398 history range never crosses the 2000 research floor',()=>{
 const r=buildLongHistoryView({ticker:'NDX',baseDate:'2000-01-03',pastYears:2,rows:[{date:'1999-12-31',close:90},{date:'2000-01-03',close:100}]});
 assert.equal(r.requestedStart,'1998-01-03');assert.equal(r.start,'2000-01-01');assert.equal(r.historyFloorApplied,true);assert.equal(r.observedCount,1);
});
test('399 historical model overlay retains supplied points only, verifies local base and excludes late/simulated records',()=>{
 const h='a'.repeat(64),a={seriesId:'local',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-26',baseClose:98,targetDate:'2024-02-02',issuedAt:'2024-01-26T22:00:00Z',recordedAt:'2024-01-26T22:00:00Z',inputAvailableThrough:'2024-01-26T21:00:00Z',points:[{date:'2024-01-30',value:101},{date:'2024-01-31',value:102},{date:'2024-02-02',value:103}]};
 const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[a,{...a,seriesId:'late',recordedAt:'2024-01-31T00:00:00Z'},{...a,seriesId:'sim',mode:'historical-simulation'},{...a,seriesId:'mismatch',baseClose:99}],observations:[{ticker:'NDX',date:'2024-01-26',close:98,availableAt:'2024-01-26T20:00:00Z',sourceRef:'fixture'}]};
 const o={...opts,asOf:'2024-02-03T00:00:00Z',consent:true};
 const r=reviewLongHistoryForecasts(packet,o);assert.equal(r.candidates.length,1);assert.equal(r.candidates[0].seriesId,'local');assert.deepEqual(r.candidates[0].points,a.points.slice(0,2));assert.equal(r.actualForecastCount,0);assert.equal(r.modelEligible,false);
 assert.equal(reviewLongHistoryForecasts(packet,{...o,rows:rows.filter(x=>x.date!=='2024-01-26')}).candidates.length,0);assert.throws(()=>reviewLongHistoryForecasts(packet,{...o,consent:false}));
});

test('400-401 institution target overlay preserves first and latest exact-date statements, not a path',()=>{
 const a={id:'i1',groupId:'g',institution:'fixture',ticker:'NDX',publishedAt:'2024-01-02T12:00:00Z',target:'2024-01-30',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
 const b={...a,id:'i2',publishedAt:'2024-01-20T12:00:00Z',value:101};
 const packet={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[a,b,{...b,id:'late',publishedAt:'2024-01-30T12:00:00Z'},{...a,id:'month',precision:'month',target:'2024-01'},{...a,id:'other',ticker:'SPX'},{...a,id:'future',target:'2024-02-01'}]};
 const o={...opts,asOf:'2024-02-03T00:00:00Z',consent:true},r=reviewLongHistoryInstitutions(packet,o);
 assert.equal(r.candidates.length,1);const g=r.candidates[0];assert.equal(g.first.id,'i1');assert.equal(g.latest.id,'i2');assert.equal(g.first.actualValue,99);assert.equal(g.latest.error,2);assert.equal(g.forecastPath,null);assert.equal(r.actualEvaluatedPairs,0);
 const conflict=reviewLongHistoryInstitutions({...packet,records:[...packet.records,{...b,id:'conflict',value:102}]},o).candidates[0];assert.equal(conflict.latest,null);assert.equal(conflict.ambiguousLatest,true);assert.equal(conflict.first.id,'i1');
 assert.throws(()=>reviewLongHistoryInstitutions(packet,{...o,consent:false}));
});

test('402-403 model point error requires matching local and packet observations before cutoff',()=>{
 const h='a'.repeat(64),a={seriesId:'local',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-26',baseClose:98,targetDate:'2024-01-31',issuedAt:'2024-01-26T22:00:00Z',recordedAt:'2024-01-26T22:00:00Z',inputAvailableThrough:'2024-01-26T21:00:00Z',points:[{date:'2024-01-29',value:101},{date:'2024-01-30',value:102},{date:'2024-01-31',value:103}]};
 const ob=(date,close,availableAt)=>({ticker:'NDX',date,close,availableAt,sourceRef:'fixture'});
 const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[a],observations:[ob('2024-01-26',98,'2024-01-26T20:00:00Z'),ob('2024-01-30',99,'2024-01-30T20:00:00Z'),ob('2024-01-31',100,'2024-01-31T20:00:00Z')]};
 const o={...opts,asOf:'2024-02-03T00:00:00Z',consent:true},check=q=>reviewLongHistoryForecasts(q,o).candidates[0];
 const g=check(packet);assert.equal(g.pairedCount,1);assert.deepEqual(g.comparisons.map(x=>x.status),['local-close-missing','paired-local','target-day-not-completed']);
 assert.equal(g.comparisons[1].errorPoints,3);assert.equal(g.comparisons[1].errorReturnPctPoints,300/98);
 for(const [observations,status] of [[packet.observations.filter(x=>x.date!=='2024-01-30'),'packet-close-missing'],[packet.observations.map(x=>x.date==='2024-01-30'?{...x,close:98}:x),'close-conflict'],[packet.observations.map(x=>x.date==='2024-01-30'?{...x,availableAt:'2024-01-31T01:00:00Z'}:x),'availability-after-cutoff']]){
 const c=check({...packet,observations});assert.equal(c.pairedCount,0);assert.equal(c.comparisons[1].status,status);assert.equal(c.comparisons[1].errorPoints,null);
 }
});

test('811 scenario guides contain only exact anchor and endpoint; no inferred intermediate forecast',()=>{
 const r=buildLongHistoryView({...opts,scenario});assert.equal(r.scenarioGuides.length,3);
 for(const g of r.scenarioGuides){assert.deepEqual(g.from,{date:'2024-01-31',value:100});assert.deepEqual(g.to,{date:'2027-01-31',value:r.endpoints.find(p=>p.scenario===g.scenario).value});assert.equal(g.intermediateForecastValues,null);assert.equal(g.forecastPath,null);assert.equal(g.basis,'user-assumption-endpoint-guide');}
 assert.equal(r.forecastPath,null);assert.deepEqual(buildLongHistoryView({...opts,scenario,showScenario:false}).scenarioGuides,[]);assert.deepEqual(buildLongHistoryView({...opts,scenario,futureYears:1}).scenarioGuides,[]);assert.deepEqual(buildLongHistoryView({...opts,scenario:{...scenario,indexLevel:101}}).scenarioGuides,[]);
 const hidden=buildLongHistoryView({...opts,scenario,showHistory:false});assert.deepEqual(hidden.segments,[]);assert.equal(hidden.scenarioGuides.length,3);
});

test('812 exact-target multi-institution publication overlay preserves revision order, conflicts and observed gaps',()=>{
 const a={id:'a1',groupId:'a',institution:'A',ticker:'NDX',publishedAt:'2024-01-02T12:00:00Z',target:'2024-01-30',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
 const record=(id,date,value,other={})=>({...a,id,publishedAt:date,value,...other});
 const packet={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[a,record('a2','2024-01-10T12:00:00Z',103),record('a2conflict','2024-01-10T12:00:00Z',105),record('a3','2024-01-20T12:00:00Z',102),record('a4','2024-01-25T10:00:00Z',101),record('b1','2024-01-05T14:00:00+09:00',110,{groupId:'b',institution:'B'}),record('b2','2024-01-27T12:00:00Z',99,{groupId:'b',institution:'B'}),record('other-scenario','2024-01-05T12:00:00Z',150,{scenario:'up'}),record('other-target','2024-01-05T12:00:00Z',150,{target:'2024-01-31'}),record('same-target-day','2024-01-30T01:00:00Z',150),record('old','2023-01-20T12:00:00Z',90),record('wrong-index','2024-01-05T12:00:00Z',150,{ticker:'SPX'})]};
 const o={...opts,asOf:'2024-02-03T00:00:00Z',consent:true,target:a.target,scenario:a.scenario},r=reviewLongHistoryInstitutionRevisions(packet,o);
 assert.deepEqual(r.series.map(x=>x.institution),['A','B']);assert.equal(r.start,'2024-01-02');assert.equal(r.end,'2024-01-30');assert.equal(r.actualAtTarget,99);
 const g=r.series[0];assert.equal(g.firstSuppliedId,'old');assert.equal(g.latestSuppliedId,'a4');assert.equal(g.entries[0].visible,false);assert.deepEqual(g.segments.map(s=>s.map(x=>x.id)),[['a1'],['a3','a4']]);assert.equal(g.entries.filter(e=>e.ambiguous).length,2);assert.equal(g.entries.find(e=>e.id==='a4').error,2);
 assert.deepEqual(r.observedSegments,[[{date:'2024-01-26',value:98}],[{date:'2024-01-30',value:99}]]);assert.equal(r.series[1].entries[0].date,'2024-01-05');assert.equal(r.series[1].entries[0].publishedAt,'2024-01-05T14:00:00+09:00');assert.equal(r.forecastPath,null);assert.equal(r.publicationVerified,false);assert.equal(r.actualEvaluatedPairs,0);
 assert.equal(reviewLongHistoryInstitutionRevisions(packet,{...o,baseDate:'2024-01-30'}).actualAtTarget,null);assert.equal(reviewLongHistoryInstitutionRevisions(packet,{...o,rows:rows.filter(x=>x.date!=='2024-01-30')}).actualAtTarget,null);assert.throws(()=>reviewLongHistoryInstitutionRevisions(packet,{...o,consent:false}));assert.throws(()=>reviewLongHistoryInstitutionRevisions(packet,{...o,target:'2024-02-01'}));assert.throws(()=>reviewLongHistoryInstitutionRevisions(packet,{...o,asOf:'2024-01-29T00:00:00Z'}));
});

test('815 interim target-distance and final exact-date error are mutually exclusive; no target-date imputation',()=>{
 const a={id:'p1',groupId:'g',institution:'fixture',ticker:'NDX',publishedAt:'2024-01-02T12:00:00Z',target:'2024-01-30',precision:'day',scenario:'base',unit:'index_points',value:105,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
 const packet={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[a,{...a,id:'p2',publishedAt:'2024-01-20T12:00:00Z',value:103},{...a,id:'future1',target:'2024-02-29',value:110},{...a,id:'future2',target:'2024-02-29',publishedAt:'2024-01-25T12:00:00Z',value:108},{...a,id:'same-day',target:'2024-01-31'},{...a,id:'month',target:'2024-01',precision:'month'},{...a,id:'year',publishedAt:'2023-12-20T12:00:00Z',target:'2023',precision:'year'},{...a,id:'late',publishedAt:'2024-01-31T12:00:00Z',target:'2024-02-29'},{...a,id:'other-index',ticker:'SPX'}]};
 const o={...opts,asOf:'2024-02-03T00:00:00Z',consent:true},r=reviewLongHistoryInstitutionEvaluations(packet,o),g=r.candidates.find(x=>x.target==='2024-01-30'),f=r.candidates.find(x=>x.target==='2024-02-29');
 assert.equal(g.evaluationStage,'final');assert.equal(g.entries[0].finalErrorPoints,6);assert.equal(g.entries[1].finalErrorPoints,4);assert.equal(g.entries[0].distanceToTargetPoints,null);assert.equal(g.firstSuppliedId,'p1');assert.equal(g.latestSuppliedId,'p2');
 assert.equal(f.evaluationStage,'interim');assert.equal(f.entries.length,2);assert.equal(f.entries[0].referenceDate,'2024-01-30');assert.equal(f.entries[0].distanceToTargetPoints,11);assert.equal(f.entries[1].distanceToTargetPoints,9);assert.equal(f.entries[0].status,'interim-reference-only');assert.equal(f.entries[0].actualValue,null);assert.equal(f.entries[0].finalErrorPoints,null);
 assert.equal(r.candidates.find(x=>x.target==='2024-01-31').evaluationStage,'interim');assert.equal(r.candidates.find(x=>x.target==='2023').entries[0].status,'final-target-precision-unresolved');assert.equal(r.candidates.find(x=>x.target==='2024-01').evaluationStage,'interim');assert.equal(r.forecastPath,null);assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.publicationVerified,false);
 const missing=reviewLongHistoryInstitutionEvaluations(packet,{...o,rows:rows.map(x=>x.date==='2024-01-30'?{...x,close:null}:x)});assert.equal(missing.candidates.find(x=>x.target==='2024-02-29').entries[0].status,'reference-gap');assert.equal(missing.candidates.find(x=>x.target==='2024-01-30').entries[0].status,'target-close-missing');
 const conflicted=reviewLongHistoryInstitutionEvaluations({...packet,records:[...packet.records,{...packet.records[1],id:'pc',value:109}]},o).candidates.find(x=>x.target==='2024-01-30');assert.equal(conflicted.latestSuppliedId,null);assert.equal(conflicted.entries[1].finalErrorPoints,null);assert.equal(conflicted.entries[1].status,'ambiguous-publication');assert.throws(()=>reviewLongHistoryInstitutionEvaluations(packet,{...o,consent:false}));
});

test('institution evaluation audits known same-target and post-target statements without leaking future publication or replacing original',()=>{
 const a={id:'before',groupId:'g',institution:'fixture',ticker:'NDX',publishedAt:'2024-01-02T12:00:00Z',target:'2024-01-30',precision:'day',scenario:'base',unit:'index_points',value:105,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
 const packet={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[a,{...a,id:'same',publishedAt:'2024-01-30T01:00:00Z',value:9999},{...a,id:'post',publishedAt:'2024-01-31T01:00:00Z',value:8888},{...a,id:'future',publishedAt:'2024-02-01T00:00:00Z',value:7777},{...a,id:'other',ticker:'SPX'}]};
 const r=reviewLongHistoryInstitutionEvaluations(packet,{...opts,baseDate:'2024-02-01',asOf:'2024-02-03T00:00:00Z',consent:true});
 assert.equal(r.eligiblePublicationCount,1);assert.deepEqual(r.excludedPublications.map(x=>[x.id,x.reason]),[['same','target-end-day'],['post','after-target-end']]);assert.equal(r.candidates[0].latestSuppliedId,'before');assert.equal(r.candidates[0].entries[0].finalErrorPoints,6);
 assert.doesNotMatch(JSON.stringify(r),/9999|8888|7777|"future"/);assert.equal(r.actualEvaluatedPairs,0);
 const earlier=reviewLongHistoryInstitutionEvaluations(packet,{...opts,baseDate:'2024-01-30',asOf:'2024-02-03T00:00:00Z',consent:true});assert.equal(earlier.excludedPublications.length,0);assert.equal(earlier.candidates[0].evaluationStage,'interim');
});
import {boundedSessions as schedule} from '../src/analysis/phase2-bounded-sessions.mjs';
import {readFile} from 'node:fs/promises';
test('offline schedule mirrors the original bounded date evidence',async()=>{
 const p=JSON.parse(await readFile(new URL('../docs/phase2/bls-bounded-calendar-rights-review-20261215.json',import.meta.url),'utf8'));
 assert.equal(p.calendar.boundedScheduleMatch,true);
 assert.deepEqual(schedule,{from:p.scope.start,to:p.scope.end,closures:p.calendar.closures,early:p.calendar.earlyCloses});
});
const checkTarget=(target,prices,baseDate='2025-01-15',precision='day')=>{
 const f={id:'issued',groupId:'g',institution:'fixture',ticker:'NDX',publishedAt:'2024-12-12T12:00:00Z',target,precision,scenario:'base',unit:'index_points',value:105,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
 const records=[f,{...f,id:'updated',value:101,publishedAt:'2025-01-01T12:00:00Z'}];
 return reviewLongHistoryInstitutionEvaluations({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{...opts,baseDate,asOf:'2026-12-21T00:00:00Z',consent:true,calendar:schedule,rows:prices.map(([date,close])=>({date,close}))}).candidates[0];
};
test('exceptional closure and weekend do not yield final error even with supplied close',()=>{
 for(const d of ['2025-01-09','2025-01-11']){
  const g=checkTarget(d,[[d,100]]);
  assert.equal(g.entries[0].status,'closed-date-conflict');assert.equal(g.entries[0].actualValue,null);
  assert.equal(g.comparison,null);
  assert.equal(checkTarget(d,[]).entries[0].status,'closed-target');
 }
});
test('null, absent and future neighbours never replace target close',()=>{
 const g=checkTarget('2025-01-08',[['2025-01-07',80],['2025-01-08',null],['2025-01-10',90],['2025-01-15',100]]);
 assert.equal(g.targetContext.state,'missing');assert.equal(g.targetContext.previous,'2025-01-07');
 assert.equal(g.targetContext.next,'2025-01-10');assert.equal(g.entries[0].finalErrorPoints,null);
 const a=checkTarget('2025-01-14',[['2025-01-15',70]]);
 assert.equal(a.targetContext.state,'absent');assert.equal(a.targetContext.next,null);
});
test('interim distance and final improvement stay distinct, closure cannot serve as interim reference',()=>{
 const d='2025-01-13',prices=[['2025-01-10',100],[d,103]];
 const x=checkTarget(d,prices,d),y=checkTarget(d,prices);
 assert.equal(x.comparison.stage,'interim');assert.equal(x.comparison.difference,4);
 assert.equal(y.comparison.stage,'final');assert.equal(y.comparison.difference,0);
 assert.equal(checkTarget(d,[['2025-01-09',105]],'2025-01-10').entries[0].status,'closed-reference');
 assert.equal(checkTarget('2025-01',prices,'2025-02-05','month').comparison,null);
});

import {institutionDistanceHistory} from '../src/analysis/phase2-long-history.mjs';
test('22-9 actual dates following a publication only, excluding cutoff and target, no retroactive revision',()=>{
 const record={id:'a',groupId:'g',institution:'fixture',ticker:'NDX',publishedAt:'2024-01-02T12:00:00Z',target:'2024-01-30',precision:'day',scenario:'base',unit:'index_points',value:105,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
 const p={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[record,{...record,id:'b',publishedAt:'2024-01-25T12:00:00Z',value:103}]};
 const o={...opts,rows:[{date:'2024-01-02',close:91},{date:'2024-01-25',close:94},...rows.slice(2)],asOf:'2024-02-03T00:00:00Z',consent:true};
 const r=reviewLongHistoryInstitutionEvaluations(p,o),g=r.candidates[0];
 const points=institutionDistanceHistory(g,r.checkpoints,r.baseDate);
 assert.deepEqual(points.map(x=>x.date),['2024-01-25','2024-01-26','2024-01-29']);
 assert.equal(points[0].latest,null);assert.equal(points[1].latest.id,'b');
 assert.equal(points[1].reduction,2);assert.equal(points[2].latest.gap,null);
 assert.equal(g.entries[1].finalErrorPoints,4);assert.equal(r.forecastPath,null);
 assert.equal(institutionDistanceHistory(g,r.checkpoints,'2024-01-26').length,1);
});
test('22-9 conflict and closed day block numerical distances without backfilling',()=>{
 const item={id:'a',publishedAt:'2025-01-03T22:00:00Z',targetValue:100,ambiguous:false};
 const g={target:'2025-01',precision:'month',entries:[item,{...item,id:'b',ambiguous:true}]};
 const points=institutionDistanceHistory(g,[{date:'2025-01-09',close:104},{date:'2025-01-10',close:108}],'2025-01-12');
 assert.equal(points[0].status,'closed');assert.equal(points[0].first.gap,null);
 assert.equal(points[1].first.gap,-8);assert.equal(points[1].latest.gap,null);assert.equal(points[1].reduction,null);
});
