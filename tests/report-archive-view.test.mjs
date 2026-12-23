import test from 'node:test';import assert from 'node:assert/strict';
import {assembleSharedReport} from '../src/analysis/shared-report-demo.mjs';
import {reportArchiveView,reportVersionNeighbors,compareReportVersionSelection,compareReportVersionContext} from '../src/analysis/report-archive-view.mjs';
const make=(id,version,kind,end,asOf,agenda)=>assembleSharedReport({records:[],kind,end,asOf,id,version,selectedIds:[],agenda},{consent:true});
const a=make('a',1,'daily','2024-01-31','2024-02-01T00:00:00Z','초기 안건'),b=make('a',2,'daily','2024-01-31','2024-02-03T00:00:00Z','수정 안건'),c=make('b',1,'weekly','2024-02-02','2024-02-02T00:00:00Z','주간'),d=make('c',1,'monthly','2024-01-31','2024-02-01T00:00:00Z','월간'),archive=[a,b,c,d];
test('350 filters existing reports, counts report identities separately from versions and latest view never substitutes old match',()=>{assert.equal(reportArchiveView(archive).totalReports,3);assert.equal(reportArchiveView(archive).matchedVersions,4);assert.equal(reportArchiveView(archive,{versions:'latest'}).matchedVersions,3);assert.equal(reportArchiveView(archive,{query:'초기 안건',versions:'latest'}).matchedVersions,0);assert.deepEqual(reportArchiveView(archive,{query:'초기 안건'}).rows,[a]);assert.deepEqual(reportArchiveView(archive,{kind:'weekly',from:'2024-02-01',to:'2024-02-01'}).rows,[c]);assert.equal(reportArchiveView(archive,{order:'period'}).rows[0],c);assert.equal(reportArchiveView(archive).rows[0],b);assert.throws(()=>reportArchiveView(archive,{from:'2024-02-02',to:'2024-01-01'}));});
test('351 same report only adjacent immutable versions and transparent agenda changes',()=>{const original=JSON.stringify(archive);const n=reportVersionNeighbors(archive,'a',2);assert.equal(n.previous,a);assert.equal(n.next,null);assert.equal(reportVersionNeighbors(archive,'a',1).next,b);assert.equal(reportVersionNeighbors(archive,'x',1),null);assert.deepEqual(compareReportVersionSelection(a,b),{added:[],removed:[],stanceChanged:[],orderChanged:false,agendaChanged:true,sourceVerified:false});assert.throws(()=>compareReportVersionSelection(a,c));assert.equal(JSON.stringify(archive),original);});

import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
test('378 frozen context compares optional discussion and reference changes without altering versions',()=>{
 const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
 const base={request_id:id(10),entry_kind:'research',title:'합성 원본',body:'가설',topic:'rates',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[]};
 const first=appendDemoShared([],base,{id:id(1),author:'A',now:'2024-01-15T00:00:00Z',consent:true}).records;
 const records=appendDemoShared(first,{...base,request_id:id(11),entry_kind:'feedback',body:'반론',parent_ids:[id(1)]},{id:id(2),author:'B',now:'2024-01-20T00:00:00Z',consent:true}).records;
 const opts={records,kind:'monthly',end:'2024-01-31',asOf:'2024-02-01T00:00:00Z',id:'context',selectedIds:[id(1)]};
 const old=assembleSharedReport(opts,{consent:true}),ref={format:'INVESTLAB_RESEARCH_SCENARIO_REFERENCE_V1',ticker:'NDX',asOf:'2024-01-30',horizon:20,model:'A',historicalMedianPct:3,matchCount:20,sample:true};
 const neo=assembleSharedReport({...opts,version:2,includeDiscussion:true,references:[ref]},{consent:true});
 const before=JSON.stringify([old,neo]),out=compareReportVersionContext(old,neo,{consent:true});
 assert.deepEqual(out.added,[id(2)]);assert.deepEqual(out.removed,[]);assert.deepEqual(out.changed,[]);
 assert.equal(out.previousDiscussionCaptured,false);assert.equal(out.currentDiscussionCaptured,true);
 assert.equal(out.contextChanges.find(x=>x.field==='references').changed,true);
 assert.deepEqual(out.contextChanges.find(x=>x.field==='overview'),{field:'overview',previousPresent:false,currentPresent:false,changed:false});
 assert.equal(out.sourceVerified,false);assert.equal(out.modelEligible,false);assert.equal(JSON.stringify([old,neo]),before);
 assert.throws(()=>compareReportVersionContext(old,neo));assert.throws(()=>compareReportVersionContext(neo,old,{consent:true}));
 const altered=structuredClone(records);altered[0].body='다른 원본';
 const latest=assembleSharedReport({...opts,records:altered,version:3,includeDiscussion:true},{consent:true});
 assert.deepEqual(compareReportVersionContext(neo,latest,{consent:true}).changed,[id(1)]);
});

test('period picker orders actual ranges and preserves versions, types and keyword scope',async()=>{
 const {archivePeriods}=await import('../src/analysis/report-archive-view.mjs');
 const list=opts=>archivePeriods(reportArchiveView(archive,opts).rows);
 assert.deepEqual(list({}).map(p=>[p.kind,p.count]),[['weekly',1],['daily',2],['monthly',1]]);
 assert.equal(list({versions:'latest',kind:'daily'})[0].count,1);
 assert.deepEqual(list({versions:'latest',query:'초기 안건'}),[]);
});
