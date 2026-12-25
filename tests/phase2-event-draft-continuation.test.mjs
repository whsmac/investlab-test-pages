import test from 'node:test';
import assert from 'node:assert/strict';
import {EVENT_DRAFT_ARCHIVE,EVENT_DRAFT_FIELDS,nextEventDraftRow,reviewEventDraftRows,validateEventDraft} from '../src/analysis/phase2-event-draft-continuation.mjs';
import {createEventDraftStore} from '../src/sync/event-draft-continuation-store.mjs';
import {EVENT_ARCHIVE_TABLE} from '../src/sync/event-revision-archive-store.mjs';
const owner='owner',asOf='2026-12-25T00:00:00.000Z',opts={consent:true,asOf},empty={count:0,headHash:null};
function draft(text='미등록 초안'){
 const fields=Object.fromEntries(EVENT_DRAFT_FIELDS.map(k=>[k,'']));
 Object.assign(fields,{nbDomain:'R01',nbStance:'supports',nbNoteKind:'question',nbNoteText:text,nbNoteDomain:'R02',nbEditorLabel:'fixture'});
 return {context:{event:{id:'MANUAL-NDX-2023-06-26-2023-07-26-2023-08-23',ticker:'NDX',date:'2023-07-26'},action:'annotate',recordId:'policy-NDX-2023-07-26',recordVersion:3},fields,officialRelease:false};
}
test('exact private draft chain and retired state are distinct from registered notebook',async()=>{
 const first=await nextEventDraftRow([],{owner,asOf,checkpoint:empty,draft:draft()});
 assert.equal(first.ordinal,1);assert.equal(first.archive_id,EVENT_DRAFT_ARCHIVE);
 const a=await reviewEventDraftRows([first],{owner,asOf});
 const second=await nextEventDraftRow([first],{owner,asOf,draft:draft('수정 미등록 초안'),checkpoint:a.checkpoint});
 const b=await reviewEventDraftRows([first,second],{owner,asOf,checkpoint:a.checkpoint});
 assert.deepEqual(b.latest.draft,draft('수정 미등록 초안'));assert.equal(b.registered,false);
 assert.equal(b.ready,true);assert.equal(b.count,2);
 assert.equal(await nextEventDraftRow([first,second],{owner,asOf,draft:b.latest.draft,checkpoint:b.checkpoint}),null);
 await assert.rejects(nextEventDraftRow([first,second],{owner,asOf,draft:draft('stale'),checkpoint:a.checkpoint}));
 await assert.rejects(reviewEventDraftRows([first],{owner,asOf,checkpoint:b.checkpoint}));
 const retired=await nextEventDraftRow([first,second],{owner,asOf,retire:true,checkpoint:b.checkpoint});
 const closed=await reviewEventDraftRows([first,second,retired],{owner,asOf});
 assert.equal(closed.ready,false);assert.equal(closed.latest.draft,null);assert.equal(closed.count,3);
 assert.deepEqual((await reviewEventDraftRows([first],{owner,asOf})).latest.draft,draft());
});
test('reject attachment, unknown key, foreign event type, changed count, tamper, future date',async()=>{
 for(const alter of [x=>x.fields.nbNoteKind='attachment',x=>x.fields.file='bytes',x=>x.context.event.ticker='OTHER',x=>x.context.recordVersion=0,x=>x.context.event.date='2023-02-30',x=>x.fields.nbNoteText='x'.repeat(20001)]){
  const d=draft();alter(d);assert.throws(()=>validateEventDraft(d));
 }
 const a=await nextEventDraftRow([],{owner,asOf,checkpoint:empty,draft:draft()});
 for(const change of [x=>x.user_id='other',x=>x.archive_id='original-archive',x=>x.ordinal=2,x=>x.body_text+=' ',x=>x.row_hash='0'.repeat(64)]){
  const r={...a};change(r);await assert.rejects(reviewEventDraftRows([r],{owner,asOf}));
 }
 await assert.rejects(reviewEventDraftRows([a],{owner,asOf:'2026-12-24T00:00:00.000Z'}));
});
function sharedClient(state){
 let user=owner,member=true,active=true;
 const client={auth:{getUser:async()=>({data:{user:{id:user,is_anonymous:user==='anonymous'}}})},from(table){
  const q={};return {select(){return this;},eq(k,v){q[k]=v;return this;},order(){return this;},async limit(n){
   if(table==='investlab_phase2_pilot_owner')return {data:member?[{user_id:owner}]:[]};
   assert.equal(table,EVENT_ARCHIVE_TABLE);assert.deepEqual(q,{user_id:owner,archive_id:EVENT_DRAFT_ARCHIVE});assert.equal(n,501);
   return {data:structuredClone(state.rows)};
  },async insert(rows){assert.equal(table,EVENT_ARCHIVE_TABLE);if(rows.some(r=>state.rows.some(a=>a.ordinal===r.ordinal)))return {error:'duplicate'};state.rows.push(...structuredClone(rows));state.writes++;return {error:null};}};
 }};
 return {store:createEventDraftStore(client,{isCurrent:()=>active}),setUser:u=>user=u,disconnect:()=>active=false,removeMember:()=>member=false};
}
test('separate sessions restore and extend exact draft, refuse stale writer, no consent, another owner or closed session',async()=>{
 const shared={rows:[],writes:0},a=sharedClient(shared),b=sharedClient(shared);
 assert.deepEqual((await a.store.read(opts)).checkpoint,empty);
 const saved=await a.store.save({...opts,checkpoint:empty,draft:draft()});
 const read=await b.store.read(opts);assert.deepEqual(read.latest.draft,draft());
 const next=await b.store.save({...opts,checkpoint:read.checkpoint,draft:draft('이어 작성')});
 await assert.rejects(a.store.save({...opts,checkpoint:saved.checkpoint,draft:draft('오래된 탭')}));
 assert.equal(shared.writes,2);assert.deepEqual((await a.store.read(opts)).latest.draft,draft('이어 작성'));
 await assert.rejects(b.store.read({...opts,consent:false}));b.setUser('another');await assert.rejects(b.store.read(opts));b.setUser(owner);b.removeMember();await assert.rejects(b.store.read(opts));
 a.disconnect();await assert.rejects(a.store.retire({...opts,checkpoint:next.checkpoint}));assert.equal(shared.writes,2);
});
