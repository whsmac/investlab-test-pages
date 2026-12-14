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
