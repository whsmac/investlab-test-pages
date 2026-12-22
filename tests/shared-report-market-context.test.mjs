import test from 'node:test';
import assert from 'node:assert/strict';
import {readReportMarketContext} from '../src/analysis/shared-report-market-context.mjs';
import {assembleSharedReport,readSharedReport,appendReportVersion} from '../src/analysis/shared-report-demo.mjs';
const opts={start:'2024-01-02',end:'2024-01-15',asOf:'2024-01-16T00:00:00Z',consent:true};
const event=()=>({format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'weekly',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'MA-2024-01-05',observation_date:'2024-01-05',context_cutoff_date:'2024-01-08',kind:'weekly_below'},{id:'MA-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-15',kind:'weekly_above'}]});
const packet=()=>({format:'INVESTLAB_FORECAST_CASE_LOCAL_V1',case:{ticker:'NDX',mode:'declared-issued',seriesId:'case-a',version:1,modelId:'A',modelVersion:'v1',parametersHash:'a'.repeat(64),inputHash:'b'.repeat(64),baseDate:'2024-01-02',targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',baseClose:100,predictedClose:110,observedClose:105,baseAvailableAt:'2024-01-02T21:00:00Z',targetAvailableAt:'2024-01-12T21:00:00Z',baseSourceRef:'fixture',targetSourceRef:'fixture'}});
const input=()=>({sample:true,events:[event()],cases:[packet()]});
test('existing event timing and case error reused; later confirmation stays visible',()=>{
 const r=readReportMarketContext(input(),opts);assert.equal(r.events.length,2);assert.equal(r.cases[0].errorPctPoints,5);assert.equal(r.cases[0].directionMatch,true);
 assert.deepEqual(r.cases[0].nearbyEvents,[{key:'NDX|MA-2024-01-12',date:'2024-01-12',confirmationDate:'2024-01-15',confirmationAfterTarget:true}]);
 assert.equal(r.causalityVerified,false);assert.equal(r.firstAvailableVerified,false);assert.equal(r.cohortCompleteness,'unknown');assert.equal(r.modelEligible,false);assert.equal(r.actualForecastCount,0);
});
test('different ticker, simulation and version stay separate',()=>{
 const p=input(),q=packet();q.case.ticker='SPX';q.case.mode='historical-simulation';p.cases.push(q);const r=readReportMarketContext(p,opts);
 assert.equal(r.cases.length,2);assert.equal(r.cases.find(x=>x.ticker==='SPX').nearbyEvents.length,0);assert.equal(r.cases.find(x=>x.ticker==='SPX').mode,'historical-simulation');
});
test('report end and availability, duplicates and consent enforced',()=>{
 const p=input();assert.throws(()=>readReportMarketContext(p,{...opts,end:'2024-01-14'}));assert.throws(()=>readReportMarketContext({...p,events:[]},{...opts,end:'2024-01-12'}));assert.throws(()=>readReportMarketContext({...p,events:[event(),event()]},opts));assert.throws(()=>readReportMarketContext({...p,cases:[packet(),packet()]},opts));assert.throws(()=>readReportMarketContext(p,{...opts,consent:false}));assert.throws(()=>readReportMarketContext({...p,sample:false},opts));
});
test('report versions preserve original attachments and legacy files',()=>{
 const o={records:[],kind:'custom',start:opts.start,end:opts.end,asOf:opts.asOf,id:'report-context',selectedIds:[]};
 const a=assembleSharedReport({...o,marketContext:input()},{consent:true});assert.deepEqual(readSharedReport(a,{consent:true}),a);
 const b=assembleSharedReport({...o,version:2},{consent:true});assert.equal(Object.hasOwn(b,'marketContext'),false);const archive=appendReportVersion(appendReportVersion([],a),b);assert.deepEqual(archive[0].marketContext,input());
 assert.throws(()=>readSharedReport({...a,marketContext:{...input(),actualAlert:true}},{consent:true}));
});

import {captureForecastReferences} from '../src/analysis/phase2-forecast-references.mjs';
import {emptyNotebook,appendNotebook} from '../src/analysis/phase2-event-notebook.mjs';
import {reportCopyText} from '../src/analysis/shared-report-copy.mjs';
const long=(patch={})=>{const context={id:'long-report',ticker:'NDX',baseDate:'2024-01-12',months:24,cutoff:'2024-01-12T20:00:00Z',indexAssumptions:{optimistic:20,base:5,pessimistic:-15},...patch},first={researchId:'study',version:1,action:'create',recordedAt:'2024-01-01T00:00:00Z',event:{id:'event',ticker:context.ticker,date:'2020-03-01'},title:'synthetic private-looking title',reason:'initial',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/raw-source',sourceVersion:'v1',publishedAt:'2023-12-01T00:00:00Z',availableAt:'2023-12-02T00:00:00Z',claim:'synthetic full snapshot claim',stance:'supports'}],relatedId:null};return captureForecastReferences(context,[{researchId:'study',version:1,disposition:'used',impact:'downward',reason:'synthetic raw reason'}],appendNotebook(emptyNotebook(),first,opts),opts);};
const only=p=>({sample:true,events:[],cases:[],longScenarios:[p]});
test('10 archive alone allowed, 24 months distinct from historical references and actual forecasts',()=>{const p=long(),r=readReportMarketContext(only(p),opts);assert.deepEqual(r.context,only(p));assert.equal(r.longScenarios[0].context.months,24);assert.equal(r.longScenarios[0].rows[0].version,1);assert.equal(r.longScenarios[0].actualForecast,false);assert.equal(r.actualForecastCount,0);assert.equal(r.modelEligible,false);});
test('10 + existing 11/12 and legacy scope each preserved',()=>{const r=readReportMarketContext({...input(),longScenarios:[long()]},opts);assert.equal(r.events.length,2);assert.equal(r.cases.length,1);assert.equal(r.longScenarios.length,1);assert.deepEqual(readReportMarketContext(input(),opts).longScenarios,[]);});
for(const [name,make] of [['no sources',()=>({sample:true,events:[],cases:[],longScenarios:[]})],['null list',()=>({...input(),longScenarios:null})],['over cap',()=>({...input(),longScenarios:Array(13).fill(long())})],['duplicate',()=>({...input(),longScenarios:[long(),long()]})],['same ID different horizon',()=>({...input(),longScenarios:[long(),long({months:36})]})],['before report',()=>only(long({baseDate:'2024-01-01',cutoff:'2024-01-01T20:00:00Z'}))],['after KST end',()=>only(long({baseDate:'2024-01-15',cutoff:'2024-01-15T20:00:00Z'}))],['unexpected field',()=>({...input(),longScenarios:[{...long(),account:'X'}]})],['non synthetic root',()=>({...only(long()),sample:false})]])test('reject report long scenario '+name,()=>assert.throws(()=>readReportMarketContext(make(),opts)));
test('report exact frozen original, copy includes summary only, later report version separate',()=>{const o={records:[],kind:'custom',start:opts.start,end:opts.end,asOf:opts.asOf,id:'report-long',selectedIds:[]},p=long(),r=assembleSharedReport({...o,marketContext:only(p)},{consent:true});assert.deepEqual(readSharedReport(r,{consent:true}),r);assert.deepEqual(r.marketContext.longScenarios[0],p);const t=reportCopyText(r,{consent:true});assert.match(t,/10. 보존 가상 전망 참조/);assert.match(t,/24개월/);assert.match(t,/study v1 · 활용 선언 · 당시 선언 근거 1건/);assert.match(t,/최신 연구기록 미연결/);for(const v of ['raw-source','synthetic full snapshot claim','synthetic raw reason','synthetic private-looking title'])assert.ok(!t.includes(v));const v2=assembleSharedReport({...o,version:2,marketContext:only(long({months:36}))},{consent:true});const a=appendReportVersion(appendReportVersion([],r),v2);assert.deepEqual(a[0].marketContext.longScenarios[0],p);assert.equal(a[1].marketContext.longScenarios[0].context.months,36);});
test('26-2 a newly confirmed earlier observation never enters the daily observation cohort',()=>{
 const p={sample:true,events:[event()],cases:[]},o={...opts,start:opts.end};
 const x=readReportMarketContext(p,o);
 assert.equal(x.events.length,0);
 assert.deepEqual(x.newlyConfirmed.map(e=>[e.date,e.confirmationDate,e.ticker]),[['2024-01-12','2024-01-15','NDX']]);
 assert.deepEqual(readReportMarketContext(p,opts).newlyConfirmed,[]);
 assert.deepEqual(readReportMarketContext(p,{...o,asOf:'2024-01-15T14:59:59Z'}).newlyConfirmed,[]);
 assert.equal(x.alertEligible,false);
});
