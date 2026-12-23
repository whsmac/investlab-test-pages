import test from 'node:test';import assert from 'node:assert/strict';
import {assembleSharedReport} from '../src/analysis/shared-report-demo.mjs';
import {mergeReportArchive,exportReportArchive,REPORT_ARCHIVE_FORMAT} from '../src/analysis/shared-report-archive-local.mjs';
const asOf='2024-02-01T00:00:00Z',opt={asOf,consent:true};
const make=(id='a',version=1,agenda='합성 원본',kind='daily')=>assembleSharedReport({records:[],kind,end:'2024-01-31',asOf,id,version,selectedIds:[],agenda},{consent:true});
test('all generated types and revisions restored in original form; duplicate is idempotent',()=>{const a=make(),b=make('a',2,'수정'),c=make('b',1,'주간','weekly'),d=make('c',1,'월간','monthly');const p=exportReportArchive([a,b,c,d],opt);const r=mergeReportArchive([],p,opt);assert.deepEqual(r.archive,[a,b,c,d]);assert.equal(r.added,4);const again=mergeReportArchive(r.archive,p,opt);assert.equal(again.added,0);assert.equal(again.unchanged,4);assert.equal(again.actualServerWrite,false);});
test('single report restoration needs predecessor; conflict rejects entire batch without mutation',()=>{const a=make(),b=make('a',2,'수정'),old=[a];assert.throws(()=>mergeReportArchive([],b,opt));assert.deepEqual(mergeReportArchive(old,b,opt).archive,[a,b]);assert.throws(()=>mergeReportArchive(old,{format:REPORT_ARCHIVE_FORMAT,reports:[make('b'),make('a',1,'충돌')]},opt));assert.deepEqual(old,[a]);});
test('future report, duplicate incoming, private data and no consent rejected',()=>{const a=make();assert.throws(()=>mergeReportArchive([],a,{...opt,asOf:'2024-01-31T00:00:00Z'}));assert.throws(()=>mergeReportArchive([],{format:REPORT_ARCHIVE_FORMAT,reports:[a,a]},opt));assert.throws(()=>mergeReportArchive([],{...a,privateData:'not allowed'},opt));assert.throws(()=>exportReportArchive([a],{...opt,consent:false}));});

import {mergeReportFiles,reportRevisionTargets} from '../src/analysis/shared-report-archive-local.mjs';
test('26-11 combine files across kinds, predecessors and duplicates regardless of selection order',()=>{
 const first=make(),second=make('a',2,'revision'),weekly=make('w',1,'week','weekly'),monthly=make('m',1,'month','monthly');
 const out=mergeReportFiles([],[second,weekly,exportReportArchive([first,monthly],opt),first],opt);
 assert.equal(out.added,4);
 assert.equal(out.unchanged,1);
 assert.deepEqual(out.archive.filter(r=>r.id==='a'),[first,second]);
 assert.deepEqual(exportReportArchive(out.archive,opt).reports,out.archive);
});
test('26-13 conflicts, unknown fields, internal duplicates and broken chains abort the entire operation',()=>{
 const old=[make()],extra=make('b');
 for(const files of [[extra,make('a',1,'conflict')],[extra,make('b',1,'conflict')],[extra,make('a',3)],[extra,{...make(),other:true}],[{format:REPORT_ARCHIVE_FORMAT,reports:[extra,extra]}]])
  assert.throws(()=>mergeReportFiles(old,files,opt));
 assert.deepEqual(old,[make()]);
 assert.throws(()=>mergeReportFiles(old,[extra],{...opt,consent:false}));
});
test('26-13 revision choices preserve independent IDs and ignore unrelated periods',()=>{
 const first=make(),second=make('a',2),other=make('b');
 const rows=[second,other,first,make('w',1,'week','weekly')];
 assert.deepEqual(reportRevisionTargets(rows,first),[second,other]);
 assert.deepEqual(reportRevisionTargets(rows,{...first,start:'2024-01-01'}),[]);
});
