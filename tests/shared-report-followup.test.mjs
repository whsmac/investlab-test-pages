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
