import {test} from 'node:test';
import assert from 'node:assert/strict';
import {archiveAudit} from '../src/phase25/archive-audit.mjs';

test('cancelled and anonymous reads cannot start archive queries',async()=>{
 await assert.rejects(archiveAudit(null,()=>false),/중단/);
 const client={auth:{getUser:async()=>({data:{user:{id:'a',is_anonymous:true}}})}};
 await assert.rejects(archiveAudit(client,()=>true),/본인/);
});
test('reject session changes across archive readers',async()=>{
 let calls=0,queries=0;
 const client={auth:{getUser:async()=>({data:{user:{id:calls++?'b':'a'}}})},from(){queries++;}};
 await assert.rejects(archiveAudit(client,()=>true),/계정 변경/);
 assert.equal(queries,0);
});
test('denied reads do not expose rows or errors',async()=>{
 const client={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(table){
  assert.equal(table,'investlab_phase2_documents');
  throw Error('private details');
 }};
 const result=await archiveAudit(client,()=>true);
 assert.equal(result.groups,undefined);
 assert.equal(result.counts?.total??0,0);
 assert.doesNotMatch(JSON.stringify(result),/owner|private details/);
});

import {completeFileBatch} from '../src/phase25/archive-audit.mjs';
test('B238 checks selected and opened counts separately and excludes extra files',()=>{
 const valid={status:'complete',selectedCount:41,openedGroups:37,openedFiles:39,unknownCount:0,duplicateCount:0};
 assert.equal(completeFileBatch(valid),true);
 for(const patch of [{selectedCount:39},{selectedCount:42},{unknownCount:1},{duplicateCount:1},
  {openedGroups:36},{openedFiles:40},{status:'error'}])assert.equal(completeFileBatch({...valid,...patch}),false);
});
import {readAccountHistory,HistoryAccessError} from '../src/market/phase15-account-history.mjs';
test('immutable archive access error only retains in-memory pieces; later explicit retry requests only remaining slice',async()=>{
 const requests=[];let owner='a';const c={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({
 select(){return this},eq(){return this},in(_,keys){this.keys=keys;return this},limit(){
  requests.push(this.keys.slice());if(this.keys[0].endsWith('_10'))return {error:{},status:403};
  return {data:this.keys.map(document_key=>({user_id:'a',module:'research_reference',revision:1,document_key,payload:{body:'fixture'}}))};
 }})};
 const token={};
 await assert.rejects(readAccountHistory(c,()=>true,'a',token),HistoryAccessError);
 await assert.rejects(readAccountHistory(c,()=>true,'a',token),HistoryAccessError);
 assert.equal(requests.length,3);assert.equal(requests[0][0],'phase15_history_b197_0');assert.equal(requests[1][0],'phase15_history_b197_10');assert.deepEqual(requests[1],requests[2]);
 owner='b';await assert.rejects(readAccountHistory(c,()=>true,'b',token),/계정/);assert.equal(requests.length,3);
});
import {readReleases,RELEASE_PREFIXES} from '../src/market/phase15-account-history.mjs';
const doc={user_id:'a',module:'research_reference',revision:1,document_key:'p15release20261229_test',payload:{format:'P15_RELEASE_1',file:'DJIA.csv',id:'dow',asOf:'2026-12-28',published:'2026-12-29',url:'https://example.org',series:'test',kind:'관측',unit:'pt',value:1}};
const now=Date.parse('2026-12-30T00:00:00Z');
function mock(){
 let owner='a',deny=true,temporary=true;const reads=[];
 const client={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({
  select(){return this},eq(){return this},order(){return this},like(_,prefix){this.prefix=prefix.slice(0,-1);return this},
  range(){reads.push(this.prefix);if(this.prefix==='p15obs'&&deny)return {status:403,error:{}};if(this.prefix==='p15week'&&temporary)return {status:503,error:{}};
   const data=this.prefix==='p15release'?[doc]:[];return {data,count:data.length};}
 })};
 return {client,reads,allow:()=>{deny=false;},recover:()=>{temporary=false;},change:()=>{owner='b';}};
}
test('explicit 403 route preserves verified separate release lanes and is marked manual only; transient remains separate',async()=>{
 const m=mock(),unavailable=[];
 const rows=await readReleases(m.client,()=>true,{now,expectedOwner:'a',onUnavailable:(id,info)=>unavailable.push([id,info])});
 assert.deepEqual(rows,[doc.payload]);assert.deepEqual(unavailable,[['p15obs',{manualOnly:true,httpStatus:403}],['p15week',{manualOnly:false,httpStatus:503}]]);
 assert.equal(m.reads.filter(k=>k==='p15obs').length,1);assert.equal(m.reads.filter(k=>k==='p15week').length,2);
 assert.ok(RELEASE_PREFIXES.every(k=>m.reads.includes(k)));
});

test('B562 malformed archive retry keeps verified release routes and discards invalid pieces',async()=>{
 let releaseReads=0,baseReads=0,ticket;
 const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from:()=>({
  select(){return this},eq(){return this},order(){return this},like(){return this},
  range(){releaseReads++;return {data:[],count:0};},
  in(_,keys){this.keys=keys;return this},
  limit(){
   if(!this.keys[0].startsWith('phase15_history_b197_'))return {data:[]};
   baseReads++;
   return {data:this.keys.map(document_key=>({user_id:'a',module:'research_reference',revision:1,document_key,payload:{body:''}}))};
  }
 })};
 const first=await archiveAudit(client,()=>true,null,null,null,handle=>{ticket=handle;});
 assert.equal(first.updates.historyFormat,true);
 assert.equal(first.updates.historyDenied,false);
 assert.equal(first.updates.unavailable,0);
 assert.ok(ticket&&releaseReads>0);
 const before=releaseReads;
 const second=await archiveAudit(client,()=>true,null,null,ticket);
 assert.equal(second.updates.historyFormat,true);
 assert.equal(releaseReads,before);
 assert.equal(baseReads,2);
 await assert.rejects(archiveAudit(client,()=>true,null,null,ticket),/만료/);
});

test('release page count failure discards the incomplete chain and retries only that prefix',async()=>{
 let bad=true,ticket;
 const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from:()=>({
  select(){return this},eq(){return this},order(){return this},like(_,prefix){this.prefix=prefix.slice(0,-1);return this},
  lt(){this.next=true;return this},in(){return this},limit(){return {data:[]}},
  range(){
   calls.push(this.prefix);
   if(this.prefix!=='p15release')return {data:[],count:0};
   if(!this.next)return {data:[doc],count:2};
   return {data:[{...doc,document_key:'p15release20261229_a'}],count:bad?2:1};
  }
 })};
 const first=await archiveAudit(client,()=>true,null,null,null,t=>{ticket=t});
 assert.equal(first.updates.brokenPages,1);
 assert.equal(first.updates.denied,0);
 assert.equal(first.updates.unavailable,1);
 calls.length=0;bad=false;
 const second=await archiveAudit(client,()=>true,null,null,ticket);
 assert.equal(second.updates.brokenPages,0);
 assert.equal(second.updates.unavailable,0);
 assert.deepEqual(calls,['p15release','p15release']);
});

test('B574 individual failures retry only their prefix without accumulating rejected rows',async()=>{
 let mode='partial',ticket;
 const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from:()=>({
  select(){return this},eq(){return this},order(){return this},like(_,prefix){this.prefix=prefix.slice(0,-1);return this},
  in(){return this},limit(){return {data:[]}},
  range(){
   calls.push(this.prefix);
   if(this.prefix!=='p15release')return {data:[],count:0};
   if(mode==='blocked')return {status:403,error:{}};
   const data=[doc,{...doc,document_key:'p15release20261229_a',payload:mode==='partial'?{}:{...doc.payload,value:2}}];
   return {data,count:data.length};
  }
 })};
 const read=()=>archiveAudit(client,()=>true,null,null,ticket,t=>{ticket=t;});
 for(const next of ['partial','partial','blocked','repaired']){
  mode=next;
  const r=await read();
  assert.equal(r.updates.rejected,next==='repaired'?0:1);
  assert.equal(r.updates.unavailable,next==='repaired'?0:1);
  assert.equal(r.updates.denied,next==='blocked'?1:0);
 }
 assert.equal(calls.filter(k=>k==='p15release').length,4);
 assert.equal(calls.filter(k=>k==='p15week').length,1);
});

test('a transient identity switch invalidates all parallel results, including retry offers',async()=>{
 let calls=0,offered=false;
 const client={auth:{getUser:async()=>({data:{user:{id:++calls===2?'other':'a'}}})},from(){throw Error('offline')}};
 await assert.rejects(archiveAudit(client,()=>true,null,null,null,()=>{offered=true}),/계정 변경/);
 assert.equal(offered,false);
});

test('scope failure in the exact-key reader discards parallel results and retry offers',async()=>{
 for(const patch of [{user_id:'other'},{module:'other'},{status:401},{status:403}]){
  let offered=false,shown=false,foreign=false;
  const client={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(){
   let key;
   const q={select:()=>q,eq:()=>q,like:()=>q,order:()=>q,in(_,keys){key=keys[0];return q;},
    async limit(){
     if(!key||key.startsWith('phase15_history_b197_'))return {data:[],count:0};
     foreign=true;
     if(patch.status)return {status:500,error:{status:patch.status}};
     return {data:[{document_key:key,user_id:'owner',module:'research_reference',...patch}],count:1};
    }};
   return q;
  }};
  await assert.rejects(archiveAudit(client,()=>true,null,()=>shown=true,null,()=>offered=true),/계정 변경/);
  assert.ok(foreign);
  assert.equal(offered||shown,false);
 }
});

test('only the pinned public FOMC edition supplies the July anchor',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {decodePinnedFomc}=await import('../src/market/load-existing-fomc-samples.mjs');
 const bytes=await readFile(new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url));
 const date=new Date('2026-12-30T00:00Z');
 const sample=await decodePinnedFomc(bytes,date);
 assert.equal(sample.rows.filter(r=>r.effectiveDate==='2023-07-27').length,1);
 await assert.rejects(decodePinnedFomc(bytes.subarray(1),date),/판본 불일치/);
});
