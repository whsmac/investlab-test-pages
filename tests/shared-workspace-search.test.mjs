import test from 'node:test';import assert from 'node:assert/strict';
import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
import {searchSharedWorkspace,relatedSharedWorkspace} from '../src/analysis/shared-workspace-search.mjs';
import {forecastContextReference} from '../src/analysis/shared-compose-context.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),opt={asOf:'2024-02-01T00:00:00Z'};
const ctx=forecastContextReference({ticker:'NDX',mode:'declared-issued',base:'2024-01-01',target:'2024-01-12',from:'2024-01-01',to:'2024-01-12',version:'first',models:['A'],event:'DD-2024-01-05'});
let rows=[];function add(n,now,extra={},author='A'){rows=appendDemoShared(rows,{request_id:id(n+100),entry_kind:'research',title:'연구 '+n,body:'원본',topic:'market',ticker:'NDX',source_module:'12',published_date:null,parent_ids:[],...extra},{author,id:id(n),now,consent:true}).records;}
add(1,'2024-01-01T15:00:00Z',{body:ctx,published_date:'2024-01-01'});
add(2,'2024-01-03T00:00:00Z',{topic:'credit',ticker:'SPX'},'B');
add(3,'2024-01-04T00:00:00Z',{entry_kind:'feedback',parent_ids:[id(1)],body:'반론 표식'},'B');
add(4,'2024-01-05T00:00:00Z',{entry_kind:'ai_answer',parent_ids:[id(3)],body:'AI 표식'},'C');
add(5,'2024-01-06T00:00:00Z',{body:ctx,topic:'credit'});
add(6,'2024-02-02T00:00:00Z',{entry_kind:'feedback',parent_ids:[id(1)],body:'미래 표식'});
test('348 exact KST dates, missing publication, compound filters, linked opt-in and cutoff',()=>{assert.deepEqual(searchSharedWorkspace(rows,{...opt,from:'2024-01-02',to:'2024-01-02'}).hits.map(h=>h.record.id),[id(1)]);assert.deepEqual(searchSharedWorkspace(rows,{...opt,from:'2024-01-01',to:'2024-01-03',dateField:'published'}).hits.map(h=>h.record.id),[id(1)]);assert.deepEqual(searchSharedWorkspace(rows,{...opt,query:'AI 표식'}).hits.map(h=>h.record.id),[id(4)]);const r=searchSharedWorkspace(rows,{...opt,query:'AI 표식',includeDiscussion:true,author:'A'});assert.equal(r.matched,1);assert.equal(r.hits[0].record.id,id(1));assert.equal(r.hits[0].direct,false);assert.equal(r.hits[0].linked[0].id,id(4));assert.equal(searchSharedWorkspace(rows,{...opt,query:'미래 표식',includeDiscussion:true}).matched,0);assert.throws(()=>searchSharedWorkspace(rows,{...opt,from:'2024-01-05',to:'2024-01-01'}));});
test('348 discussion sort uses actual linked feedback/AI timestamp and excludes future',()=>{const a=searchSharedWorkspace(rows,{...opt,author:'A',sort:'discussion'});assert.deepEqual(a.hits.map(x=>x.record.id),[id(5),id(1)]);assert.equal(a.hits[1].activityAt,'2024-01-05T00:00:00.000Z');});
test('349 exact declared event relationship, shared lineage, no unrelated index or future records',()=>{const r=relatedSharedWorkspace(rows,id(1),opt);assert.ok(r.hits.some(h=>h.record.id===id(4)&&h.sharedRoot));assert.ok(r.hits.some(h=>h.record.id===id(5)&&h.sameEvent));assert.ok(!r.hits.some(h=>[id(2),id(3),id(6)].includes(h.record.id)));assert.ok(r.hits.every(h=>!h.independentEvidenceVerified));assert.equal(r.modelEligible,false);});

test('priority precedes truncation, while topic, author and domain intersect',()=>{
 const reviews=new Map([[id(1),{domains:['R02'],priority:'urgent-review'}],[id(2),{domains:['R03'],priority:'routine-review'}]]);
 const opts={...opt,reviews,sort:'priority'};
 assert.equal(searchSharedWorkspace(rows,{...opts,limit:1}).hits[0].record.id,id(1));
 const filter={...opts,topic:'market',author:'A',domain:'R02'};
 assert.equal(searchSharedWorkspace(rows,filter).matched,1);
 assert.equal(searchSharedWorkspace(rows,{...filter,author:'B'}).matched,0);
 assert.equal(searchSharedWorkspace(rows,{...filter,reviews:new Map()}).matched,0);
});
test('local evidence matches metadata and AI text, respects entry, day and linked discussion',()=>{
 const e=(n,data)=>({entryId:id(n),observedDate:'2024-01-20',...data});
 const evidence=new Map([[id(1),[e(1,{name:'테스트.PDF'}),e(2,{label:'잘못된 연결'}),e(1,{observedDate:'2024-02-02',label:'사후 자료'})]],[id(4),[e(4,{question:'합성 질문',answer:'첨부 답변'})]]]);
 const find=(query,includeDiscussion=false)=>searchSharedWorkspace(rows,{...opt,query,evidence,includeDiscussion});
 assert.equal(find('테스트.pdf').hits[0].attachmentMatch,true);
 assert.equal(find('잘못된 연결').matched,0);
 assert.equal(find('사후 자료').matched,0);
 assert.equal(find('합성 질문').matched,1);
 assert.equal(find('첨부 답변',true).hits.find(h=>h.record.id===id(1)).linked[0].id,id(4));
});

test('shared references connect unrelated topics once, without exposing source text',()=>{
 const items=n=>[{kind:'url',url:'https://example.org/paper'},{kind:'file',sha256:'a'.repeat(64)}]
  .map(item=>({...item,entryId:id(n),observedDate:'2024-01-01'}));
 const evidence=new Map([[id(1),items(1)],[id(2),items(2)],[id(3),items(3)]]);
 const find=()=>relatedSharedWorkspace(rows,id(1),{...opt,evidence}).hits;
 const matches=find().filter(h=>h.record.id===id(2));
 assert.equal(matches.length,1);
 assert.deepEqual(matches[0].reasons,['동일 출처 URL','동일 파일 식별값']);
 assert.equal(matches[0].sourceCount,2);
 assert.equal(matches[0].independentEvidenceVerified,false);
 assert.ok(!find().some(h=>h.record.id===id(3)));
 evidence.get(id(2))[0].observedDate='2025-01-01';
 evidence.get(id(2))[1].entryId=id(5);
 assert.ok(!find().some(h=>h.record.id===id(2)));
});

test('search and timeline page after sorting and filtering without losing the 51st item',async()=>{
 const {sharedLineageTimeline}=await import('../src/analysis/shared-lineage-timeline.mjs');
 const many=[rows[0]];
 for(let n=2;n<=54;n++)many.push({...rows[1],id:id(n),parent_ids:[id(1)],entry_kind:'feedback',created_at:'2024-01-04T00:00:00Z'});
 const search=offset=>searchSharedWorkspace(many,{...opt,author:'B',offset}).hits.map(h=>h.record.id);
 const history=offset=>sharedLineageTimeline(many,id(1),{...opt,kind:'feedback',offset}).rows.map(h=>h.record.id);
 for(const list of [search,history]){
  assert.equal(list(0).length,50);
  assert.equal(list(50).length,3);
  assert.equal(new Set([...list(0),...list(50)]).size,53);
  assert.throws(()=>list(-1));
 }
 assert.deepEqual(search(50),[id(4),id(3),id(2)]);
 assert.deepEqual(history(50),[id(52),id(53),id(54)]);
});
