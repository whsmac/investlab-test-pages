import test from 'node:test';
import assert from 'node:assert/strict';
import {createRestoreTask,readAccountBundle} from '../src/market/phase15-account-restore.mjs';
const client=owner=>({auth:{getUser:async()=>({data:{user:{id:owner}}})}});
test('B296 manual retry after exhausted automatic budget reuses already-verified files and reads missing prefixes only',async()=>{
 let historyReads=0,extraReads=[],owner='a',complete=false;
 const history=async()=>{historyReads++;return ['file'];};
 const extra=async(c,current,o)=>{extraReads.push(o.only);if(!complete)o.onUnavailable('p15obs');return o.only?[]:[{asOf:'2026-12-27'}];};
 const worker=async(current,resume,defer)=>{
  const b=await readAccountBundle(client(owner),current,{history,extra,resume});
  return {b,scheduled:b.unavailable?.length?defer(b):false};
 };
 const callbacks=[],cleared=[];
 const task=createRestoreTask(worker,{delays:[1],set:f=>{callbacks.push(f);return callbacks.length;},unset:n=>cleared.push(n)});
 const first=await task.run();assert.equal(first.scheduled,true);assert.equal(historyReads,1);
 const second=await task.online();assert.equal(second.scheduled,false);assert.deepEqual(extraReads,[undefined,['p15obs']]);
 assert.equal(task.run(),undefined);assert.equal(task.online(),undefined);
 complete=true;const third=await task.retryNow();assert.equal(third.b.files,undefined);assert.equal(third.b.rows.length,1);
 assert.equal(historyReads,1);assert.deepEqual(extraReads,[undefined,['p15obs'],['p15obs']]);
 assert.equal(task.run(),undefined);
 callbacks[0]();assert.equal(extraReads.length,3);
});
test('B297 completed visit coalesces passive events; explicit clear/hide invalidate tickets and owner-change cannot reuse',async()=>{
 let histories=0,owner='a',calls=0,fail=false;
 const history=async()=>{histories++;return ['file'];};
 const extra=async(c,current,o)=>{calls++;if(fail)o.onUnavailable('p15obs');return [];};
 const worker=async(current,resume,defer)=>{
  const b=await readAccountBundle(client(owner),current,{history,extra,resume});
  if(b.unavailable?.length)defer(b);return b;
 };
 const task=createRestoreTask(worker,{delays:[]});
 await task.run();assert.equal(task.run(),undefined);assert.equal(calls,1);
 task.hide();await task.run();assert.equal(histories,2);
 fail=true;await task.retryNow();owner='b';
 await assert.rejects(task.retryNow(),/changed-account/);assert.equal(histories,3);
 task.clear();assert.equal(task.run(),undefined);await task.retryNow();assert.equal(histories,4);
});
