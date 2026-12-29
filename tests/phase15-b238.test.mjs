import test from 'node:test';
import assert from 'node:assert/strict';
import {createRestoreTask,readAccountBundle,restoreCompletion} from '../src/market/phase15-account-restore.mjs';
import {HistoryTransportError} from '../src/market/phase15-account-history.mjs';
const client=owner=>({auth:{getUser:async()=>({data:{user:{id:owner}}})}});
test('B238 complete counts require exact archive selection and no unknown or duplicate files',()=>{
 const v={status:'complete',openedGroups:37,openedFiles:39,selectedCount:41,unknownCount:0,duplicateCount:0},b={ok:true,rejected:0,unavailable:[]};
 assert.equal(restoreCompletion(v,b),'복원 완료');
 for(const patch of [{selectedCount:40},{selectedCount:42},{unknownCount:1},{duplicateCount:1},{unknownCount:undefined}])assert.equal(restoreCompletion({...v,...patch},b),'일부 미복원');
});
test('B238 scoped retry uses successful archive and only missing release prefix; owner change blocked',async()=>{
 let histories=0,calls=[];
 const history=async()=>{histories++;return ['file'];};
 const extra=async(c,current,o)=>{calls.push(o.only);if(!o.only){o.onUnavailable('p15obs');return [{asOf:'2026-12-27'}];}return [{asOf:'2026-12-28'}];};
 const first=await readAccountBundle(client('a'),()=>true,{history,extra});
 assert.deepEqual(first.unavailable,['p15obs']);assert.equal(first.rows.length,1);
 const retry=await readAccountBundle(client('a'),()=>true,{history,extra,resume:first});
 assert.equal(histories,1);assert.deepEqual(calls,[undefined,['p15obs']]);assert.equal(retry.files,undefined);
 assert.deepEqual(retry.rows.map(r=>r.asOf),['2026-12-28','2026-12-27']);
 await assert.rejects(()=>readAccountBundle(client('b'),()=>true,{history,extra,resume:first}),/changed-account/);
 await assert.rejects(()=>readAccountBundle(client('a'),()=>true,{history,extra,resume:first}),/changed-account/);
});
test('B238 coalesces, scope retry cancelled on hide, stale timer cannot restart cleared account',async()=>{
 const callbacks=[],cleared=[],runs=[];
 const worker=async(current,resume,defer)=>{
  runs.push(resume);
  const b=await readAccountBundle(client('a'),current,{history:async()=>{throw new HistoryTransportError()},extra:async()=>[] ,resume});
  defer(b);return b;
 };
 const task=createRestoreTask(worker,{set:f=>{callbacks.push(f);return callbacks.length;},unset:n=>cleared.push(n)});
 const first=task.run();assert.equal(task.run(),first);await first;assert.equal(callbacks.length,1);assert.equal(runs.length,1);
 task.hide();callbacks[0]();assert.equal(runs.length,1);assert.deepEqual(cleared,[1]);
 await task.run();assert.equal(runs.length,2);assert.equal(runs[1],undefined);
 task.clear();callbacks[1]();assert.equal(task.run(),undefined);assert.equal(runs.length,2);
});
