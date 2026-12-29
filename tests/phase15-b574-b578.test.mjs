import test from 'node:test';
import assert from 'node:assert/strict';
import {readReleases,restoredReleasePrefix} from '../src/market/phase15-account-history.mjs';
import {createRestoreTask,readAccountBundle,restoreCompletion} from '../src/market/phase15-account-restore.mjs';
const now=Date.parse('2026-12-30T00:00:00Z');
const doc=(key,value,revision=1)=>({user_id:'a',module:'research_reference',revision,document_key:'p15release20261229_'+key,payload:{format:'P15_RELEASE_1',file:'DJIA.csv',id:'dow',asOf:'2026-12-28',published:'2026-12-29',url:'https://example.org',series:'fixture',kind:'관측',unit:'pt',value}});
function fixture(){
 let mode='bad',transient=true,owner='a';const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({
 select(){return this},eq(){return this},like(_,prefix){this.prefix=prefix.slice(0,-1);return this},order(){return this},range(){
 calls.push(this.prefix);
 if(this.prefix==='p15release'){
  if(mode==='denied')return {error:{},status:403};
  return {data:[doc('z',10),doc('y',20,mode==='bad'?2:1)],count:2};
 }
 if(this.prefix==='p15obs'&&transient)return {error:{},status:503};
 return {data:[],count:0};
 }})};
 return {client,calls,set:x=>{mode=x;},recover:()=>{transient=false;},change:()=>{owner='b';}};
}
const complete={status:'complete',openedGroups:37,openedFiles:39,selectedCount:41,unknownCount:0,duplicateCount:0};
test('invalid individual release preserves good row; automatic other lane then scoped manual retry replaces its slice once',async()=>{
 const m=fixture();let base=0;
 const history=async()=>{base++;return ['fixture'];};
 const extra=(c,current,o)=>readReleases(c,current,{...o,now});
 const task=createRestoreTask(async(current,resume,defer)=>{
  const b=await readAccountBundle(m.client,current,{history,extra,resume});return {b,auto:b.unavailable?.length?defer(b):false};
 },{set:()=>1,unset:()=>{}});
 const first=await task.run();assert.equal(first.auto,true);assert.equal(first.b.rejected,1);assert.deepEqual(first.b.manualUnavailable,['p15release']);assert.equal(first.b.rows.length,1);
 assert.equal(restoredReleasePrefix(first.b.rows[0]),'p15release');assert.equal(restoreCompletion(complete,first.b),'일부 미복원');
 let from=m.calls.length;m.recover();const second=await task.online();
 assert.deepEqual(m.calls.slice(from),['p15obs']);assert.equal(second.b.rejected,1);assert.deepEqual(second.b.unavailable,['p15release']);assert.equal(second.auto,false);
 from=m.calls.length;m.set('denied');const failed=await task.retryNow();assert.deepEqual(m.calls.slice(from),['p15release']);assert.deepEqual(failed.b.rows,first.b.rows);assert.equal(failed.b.rejected,1);
 from=m.calls.length;m.set('good');const fixed=await task.retryNow();assert.deepEqual(m.calls.slice(from),['p15release']);assert.equal(fixed.b.rows.length,2);assert.equal(new Set(fixed.b.rows.map(r=>r.value)).size,2);assert.equal(fixed.b.rejected,0);assert.equal(fixed.b.unavailable,undefined);assert.equal(base,1);assert.equal(restoreCompletion(complete,fixed.b),'복원 완료');
});
test('malformed-row retry ticket is invalid for a different owner',async()=>{
 const m=fixture();m.recover();
 const opts={history:async()=>['fixture'],extra:(c,current,o)=>readReleases(c,current,{...o,now})};
 const a=await readAccountBundle(m.client,()=>true,opts);assert.deepEqual(a.unavailable,['p15release']);m.change();
 await assert.rejects(readAccountBundle(m.client,()=>true,{...opts,resume:a}),/changed-account/);
});
