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
