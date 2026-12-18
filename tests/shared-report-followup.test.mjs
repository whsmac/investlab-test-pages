import test from 'node:test';import assert from 'node:assert/strict';
import {assembleSharedReport} from '../src/analysis/shared-report-demo.mjs';
import {prepareReportFollowup} from '../src/analysis/shared-report-followup.mjs';
import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),asOf='2024-01-16T00:00:00Z';
const records=appendDemoShared([],{request_id:id(10),entry_kind:'research',title:'합성 원본',body:'연구',topic:'market',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[]},{id:id(1),author:'A',now:'2024-01-11T00:00:00Z',consent:true}).records;
const c={format:'INVESTLAB_FORECAST_CASE_LOCAL_V1',case:{ticker:'NDX',mode:'declared-issued',seriesId:'case-a',version:1,modelId:'A',modelVersion:'v1',parametersHash:'a'.repeat(64),inputHash:'b'.repeat(64),baseDate:'2024-01-02',targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',baseClose:100,predictedClose:110,observedClose:105,baseAvailableAt:'2024-01-02T21:00:00Z',targetAvailableAt:'2024-01-12T21:00:00Z',baseSourceRef:'fixture',targetSourceRef:'fixture'}};
const report=assembleSharedReport({records,kind:'weekly',end:'2024-01-15',asOf,id:'fixture',selectedIds:[id(1)],marketContext:{sample:true,events:[],cases:[c]}},{consent:true});
const opt={archive:[report],records,requestId:id(11),asOf,consent:true};
test('saved report version and matching parent only; no auto publication',async()=>{const d=await prepareReportFollowup(report,{...opt,parentIds:[id(1)]});assert.equal(d.entry_kind,'derived');assert.deepEqual(d.parent_ids,[id(1)]);assert.match(d.body,/원본: fixture v1/);assert.match(d.body,/[a-f0-9]{64}/);assert.equal(records.length,1);const e=await prepareReportFollowup(report,{...opt,records:[]});assert.equal(e.entry_kind,'research');});
test('case metrics reconstructed from saved report, not editable score',async()=>{const d=await prepareReportFollowup(report,{...opt,mode:'performance',caseKey:JSON.stringify(['NDX','declared-issued','case-a',1])});assert.match(d.body,/오차 5.00%p/);assert.match(d.body,/전체 성과나 원인/);assert.equal(d.ticker,'NDX');});
test('reject unsaved, changed parent, invalid case and missing consent',async()=>{for(const patch of [{archive:[]},{parentIds:[id(1)],records:[{...records[0],body:'다른 원본'}]},{mode:'performance',caseKey:'missing'},{consent:false}])await assert.rejects(prepareReportFollowup(report,{...opt,...patch}));});

test('selected derived follow-up rejects a changed ancestor even when selected record is identical',async()=>{
 const derived=appendDemoShared(records,{request_id:id(12),entry_kind:'derived',title:'합성 파생',body:'연구 보완',topic:'market',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[id(1)]},{id:id(2),author:'B',now:'2024-01-14T00:00:00Z',consent:true}).records;
 const r=assembleSharedReport({records:derived,kind:'weekly',end:'2024-01-15',asOf,id:'lineage',selectedIds:[id(2)]},{consent:true});
 const options={...opt,archive:[r],records:derived,parentIds:[id(2)]};
 const d=await prepareReportFollowup(r,options);
 assert.deepEqual(d.parent_ids,[id(2)]);
 const changed=structuredClone(derived);changed[0].body='변경 원본';
 assert.deepEqual(changed[1],derived[1]);
 await assert.rejects(prepareReportFollowup(r,{...options,records:changed}),/동일 원본·계보/);
 assert.equal(derived[0].body,'연구');
 assert.equal(r.records[0].body,'연구');
});

import {captureForecastReferences} from '../src/analysis/phase2-forecast-references.mjs';
import {emptyNotebook,appendNotebook} from '../src/analysis/phase2-event-notebook.mjs';
const scenario=(months=24,ticker='NDX')=>{const context={id:'scenario-a',ticker,baseDate:'2024-01-12',months,cutoff:'2024-01-12T20:00:00Z',indexAssumptions:{optimistic:20,base:5,pessimistic:-15}},first={researchId:'study',version:1,action:'create',recordedAt:'2024-01-01T00:00:00Z',event:{id:'event',ticker,date:'2020-03-01'},title:'raw title',reason:'initial',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/private-raw',sourceVersion:'v1',publishedAt:'2023-12-01T00:00:00Z',availableAt:'2023-12-02T00:00:00Z',claim:'raw claim',stance:'supports'}],relatedId:null};return captureForecastReferences(context,[{researchId:'study',version:1,disposition:'used',impact:'downward',reason:'raw reason'}],appendNotebook(emptyNotebook(),first,opt),opt);};
const longReport=(version,months)=>assembleSharedReport({records,kind:'weekly',end:'2024-01-15',asOf,id:'long-report',version,selectedIds:[id(1)],marketContext:{sample:true,events:[],cases:[c],longScenarios:[scenario(months),scenario(months,'SPX')]}},{consent:true});
const key=JSON.stringify(['NDX','scenario-a']);
test('793 exact frozen report-specific long scenario draft, no raw narrative or publication',async()=>{const a=longReport(1,24),b=longReport(2,36),o={...opt,archive:[a,b],mode:'long-scenario',scenarioKey:key,parentIds:[id(1)]},before=JSON.stringify([a,b,records]);const x=await prepareReportFollowup(a,o),y=await prepareReportFollowup(b,o);
 assert.match(x.body,/원본: long-report v1/);assert.match(x.body,/전망 기간: 24개월/);assert.match(y.body,/전망 기간: 36개월/);assert.match(y.body,/연구 study v1 · 활용 선언 · 당시 선언 근거 1건/);assert.match(y.body,/실제 발행·원문 진위·성과 미검증/);assert.equal(y.ticker,'NDX');assert.equal(y.entry_kind,'derived');assert.deepEqual(y.parent_ids,[id(1)]);assert.notEqual(x.body.match(/[a-f0-9]{64}/)[0],y.body.match(/[a-f0-9]{64}/)[0]);for(const s of ['raw title','raw claim','raw reason','private-raw'])assert.ok(!y.body.includes(s));assert.equal(JSON.stringify([a,b,records]),before);
 const z=await prepareReportFollowup(a,{...o,scenarioKey:JSON.stringify(['SPX','scenario-a']),parentIds:[]});assert.equal(z.ticker,'SPX');assert.equal(z.entry_kind,'research');});
test('793 invalid, mixed or unpreserved selections refused; legacy performance still separate',async()=>{const a=longReport(1,24),o={...opt,archive:[a],mode:'long-scenario',scenarioKey:key};for(const patch of [{scenarioKey:'missing'},{scenarioKey:null},{caseKey:JSON.stringify(['NDX','declared-issued','case-a',1])},{mode:'discussion'},{mode:'performance'},{archive:[]},{consent:false}])await assert.rejects(prepareReportFollowup(a,{...o,...patch}));await assert.rejects(prepareReportFollowup(report,{...opt,mode:'long-scenario',scenarioKey:key}));const p=await prepareReportFollowup(a,{...o,mode:'performance',scenarioKey:null,caseKey:JSON.stringify(['NDX','declared-issued','case-a',1])});assert.match(p.body,/오차 5.00%p/);});
