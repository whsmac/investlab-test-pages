import test from 'node:test';
import assert from 'node:assert/strict';
import {readAccountHistory,HistoryFormatError} from '../src/market/phase15-account-history.mjs';
import {createRestoreTask,readAccountBundle,restoreCompletion} from '../src/market/phase15-account-restore.mjs';
function mock(){
 let owner='a',failure='missing';const requests=[];
 const client={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({
  select(){return this},eq(){return this},in(_,keys){this.keys=keys;return this},limit(){
   const keys=this.keys;requests.push(keys.slice());
   if(keys[0].endsWith('_10')&&failure==='missing')return {data:[]};
   return {data:keys.map(document_key=>({user_id:failure==='foreign'?'b':owner,module:'research_reference',revision:1,document_key,payload:{body:failure==='body'?'':'YQ=='}}))};
  }
 })};
 return {client,requests,fail:x=>{failure=x;},change:x=>{owner=x;}};
}
test('same-owner missing archive leaves independently verified release rows, manual retry reopens archive only',async()=>{
 const m=mock(),extraCalls=[];let historyCalls=0;
 const history=(...args)=>{historyCalls++;return readAccountHistory(...args);};
 const extra=async(c,current,o)=>{extraCalls.push(o.only);return [{asOf:'2026-12-28'}];};
 const task=createRestoreTask(async(current,resume,defer)=>{
  const b=await readAccountBundle(m.client,current,{history,extra,resume});
  return {b,auto:b.unavailable?.length?defer(b):false};
 },{set:()=>assert.fail('manual-only'),unset:()=>{}});
 const first=await task.run();assert.equal(first.auto,false);assert.deepEqual(first.b.unavailable,['history']);
 assert.deepEqual(first.b.manualUnavailable,['history']);assert.equal(first.b.rows.length,1);assert.equal(first.b.historyIssue,'archive-format');
 assert.equal(restoreCompletion({status:'complete',openedGroups:37,openedFiles:39,selectedCount:41,unknownCount:0,duplicateCount:0},first.b),'일부 미복원');
 assert.equal(task.online(),undefined);
 const before=m.requests.length;m.fail('body');
 const second=await task.retryNow();assert.deepEqual(second.b.rows,first.b.rows);assert.equal(second.auto,false);
 assert.equal(historyCalls,2);assert.deepEqual(extraCalls,[undefined]);
 assert.equal(m.requests[before][0],'phase15_history_b197_0'); // no malformed archive cache
});
test('bad complete digest is manual-only, foreign archive identity stays fail-closed',async()=>{
 const m=mock(),token={};m.fail('digest');
 await assert.rejects(readAccountHistory(m.client,()=>true,'a',token),HistoryFormatError);
 m.fail('foreign');
 await assert.rejects(readAccountBundle(m.client,()=>true,{extra:async()=>[{asOf:'2026-12-28'}]}),e=>!(e instanceof HistoryFormatError)&&/계정/.test(e.message));
});
