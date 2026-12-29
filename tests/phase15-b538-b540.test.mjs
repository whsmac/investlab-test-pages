import test from 'node:test';
import assert from 'node:assert/strict';
import {createRestoreTask,readAccountBundle,restoreCompletion} from '../src/market/phase15-account-restore.mjs';
import {HistoryTransportError,HistoryAccessError,RELEASE_PREFIXES} from '../src/market/phase15-account-history.mjs';
const client=owner=>({auth:{getUser:async()=>({data:{user:{id:owner}}})}});
test('simultaneous archive transport and release failure retain bounded scoped retry, with no completion claim',async()=>{
 let ready=false,allow=false,histories=0;const extraCalls=[];
 const history=async()=>{histories++;if(!ready)throw new HistoryTransportError();return ['fixture'];};
 const extra=async(c,current,o)=>{extraCalls.push(o.only);if(!allow)throw Error('invalid release');return [{asOf:'2026-12-28'}];};
 const task=createRestoreTask(async(current,resume,defer)=>{
  const b=await readAccountBundle(client('a'),current,{history,extra,resume});
  return {b,retry:b.unavailable?.length?defer(b):false};
 },{set:()=>1,unset:()=>{}});
 const first=await task.run();
 assert.equal(first.b.ok,false);assert.deepEqual(first.b.files,[]);assert.deepEqual(first.b.unavailable,['history',...RELEASE_PREFIXES]);assert.equal(first.retry,true);
 assert.equal(restoreCompletion({status:'complete',openedGroups:37,openedFiles:39,selectedCount:41,unknownCount:0,duplicateCount:0},first.b),'일부 미복원');
 ready=true;
 const second=await task.online();assert.deepEqual(second.b.files,['fixture']);assert.equal(second.retry,false);assert.deepEqual(second.b.unavailable,RELEASE_PREFIXES);assert.deepEqual(extraCalls,[undefined]);
 allow=true;const third=await task.retryNow();assert.equal(third.b.files,undefined);assert.equal(third.b.unavailable,undefined);assert.equal(third.b.rows.length,1);assert.equal(histories,2);assert.deepEqual(extraCalls,[undefined,[...RELEASE_PREFIXES]]);
});
test('verified prior release stays local on simultaneous later failures; new owner cannot reuse ticket',async()=>{
 let stage=0;const history=async()=>{throw new HistoryAccessError();};
 const extra=async(c,current,o)=>{if(stage++===0){o.onUnavailable('p15obs');return [{asOf:'2026-12-27'}];}throw Error('invalid');};
 const first=await readAccountBundle(client('a'),()=>true,{history,extra});
 const second=await readAccountBundle(client('a'),()=>true,{history,extra,resume:first});
 assert.equal(second.ok,false);assert.deepEqual(second.rows,first.rows);assert.deepEqual(second.unavailable,['history','p15obs']);assert.deepEqual(second.manualUnavailable,['history','p15obs']);
 await assert.rejects(readAccountBundle(client('b'),()=>true,{history,extra,resume:second}),/changed-account/);
});
