import "./shared-workspace-search.test.mjs";
import test from 'node:test';import assert from 'node:assert/strict';
import {prepareSharedText,appendDemoShared,searchDemoShared,demoLineage} from '../src/analysis/shared-knowledge-demo.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),time=n=>'2024-01-01T00:00:'+String(n).padStart(2,'0')+'Z';
const draft=(n,extra={})=>({request_id:id(n+100),entry_kind:'research',title:'',body:'금리 연구',topic:'rates',ticker:'NDX',source_module:'08',published_date:null,parent_ids:[],...extra});
const add=(records,n,extra={},author='A')=>appendDemoShared(records,draft(n,extra),{author,id:id(n),now:time(n),consent:true});
test('explicit confirmation, exact allowed fields and minimal text entry',()=>{assert.throws(()=>prepareSharedText(draft(1)));assert.throws(()=>prepareSharedText({...draft(1),account:'private'},{consent:true}));assert.throws(()=>prepareSharedText({...draft(1),body:' '},{consent:true}));assert.equal(prepareSharedText(draft(1),{consent:true}).title,'');});
test('append-only feedback, multiple parents and roots deduplicated',()=>{const a=add([],1).records,b=add(a,2,{entry_kind:'feedback',parent_ids:[id(1)],body:'반론'},'B').records,c=add(b,3,{entry_kind:'derived',parent_ids:[id(1),id(2)],body:'종합'},'C').records;assert.equal(a.length,1);assert.equal(c[0].body,'금리 연구');assert.equal(demoLineage(c,id(1)).children.length,2);assert.deepEqual(demoLineage(c,id(3)).rootIds,[id(1)]);assert.equal(demoLineage(c,id(3)).modelEligible,false);});
test('unknown, duplicate, orphan and future parents rejected',()=>{const a=add([],1).records;for(const p of [[],[id(2)],[id(1),id(1)]])assert.throws(()=>add(a,2,{entry_kind:'derived',parent_ids:p}));assert.throws(()=>add(a,2,{entry_kind:'research',parent_ids:[id(1)]}));assert.throws(()=>appendDemoShared(a,draft(2,{entry_kind:'feedback',parent_ids:[id(1)]}),{author:'B',id:id(2),now:time(1),consent:true}));});
test('literal text and combined filters, date half-open, newest first',()=>{const a=add([],1).records,b=add(a,2,{body:'금리 % 검토',ticker:'SPX'},'B').records;assert.deepEqual(searchDemoShared(b,{query:'금리'}).map(r=>r.id),[id(2),id(1)]);assert.equal(searchDemoShared(b,{query:'%',ticker:'SPX',author:'B',from:time(2)}).length,1);assert.equal(searchDemoShared(b,{to:time(2)}).length,1);assert.equal(searchDemoShared(b,{module:'12'}).length,0);assert.throws(()=>searchDemoShared(b,{limit:101}));});
test('same request exact retry no-op, conflict rejected, different authors independent',()=>{const a=add([],1).records;assert.equal(appendDemoShared(a,draft(1),{author:'A',id:id(2),now:time(2),consent:true}).duplicate,true);assert.throws(()=>appendDemoShared(a,draft(1,{body:'변경'}),{author:'A',id:id(2),now:time(2),consent:true}));assert.equal(appendDemoShared(a,draft(1),{author:'B',id:id(2),now:time(2),consent:true}).records.length,2);});

test('full workspace permits exact retry only, not a new entry',()=>{
 const a=add([],1).records;
 const full=[...a,...Array.from({length:499},(_,i)=>({...a[0],id:id(i+1000),request_id:id(i+2000)}))];
 const retry=appendDemoShared(full,draft(1),{author:'A',id:id(2),now:time(2),consent:true});
 assert.equal(retry.duplicate,true);assert.equal(retry.records,full);
 assert.throws(()=>add(full,2),/한도/);
 assert.throws(()=>appendDemoShared(full,draft(1,{body:'다른 내용'}),{author:'A',id:id(2),now:time(2),consent:true}),/다른 내용/);
});
