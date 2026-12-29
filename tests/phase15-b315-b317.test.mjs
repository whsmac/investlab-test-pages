import test from 'node:test';
import assert from 'node:assert/strict';
import {createRestoreTask,readAccountBundle} from '../src/market/phase15-account-restore.mjs';
import {RELEASE_PREFIXES} from '../src/market/phase15-account-history.mjs';
const client=owner=>({auth:{getUser:async()=>({data:{user:{id:owner}}})}});
test('non-transient release failure preserves base and waits for explicit scoped retry, no passive retry',async()=>{
 let owner='a',historyCalls=0,extraCalls=[],fail=true,timers=0;
 const history=async()=>{historyCalls++;return ['fixture'];};
 const extra=async(c,current,o)=>{extraCalls.push(o.only);if(fail){o.onInvalid();throw Error('nontransient');}return [{asOf:'2026-12-28'}];};
 const task=createRestoreTask(async(current,resume,defer)=>{const b=await readAccountBundle(client(owner),current,{history,extra,resume});return {b,retry:b.unavailable?.length?defer(b):false};},{set:()=>{timers++;}});
 const first=await task.run();assert.equal(first.b.ok,false);assert.equal(first.retry,false);assert.equal(first.b.rejected,0);assert.deepEqual(first.b.unavailable,RELEASE_PREFIXES);
 assert.equal(task.online(),undefined);assert.equal(task.run(),undefined);assert.equal(timers,0);
 fail=false;const next=await task.retryNow();assert.equal(next.b.ok,true);assert.equal(next.b.files,undefined);assert.equal(historyCalls,1);assert.deepEqual(extraCalls,[undefined,[...RELEASE_PREFIXES]]);
});
test('failed scoped release call keeps earlier verified rows but does not accept partial invalid results; owner change fails closed',async()=>{
 let stage=0;
 const history=async()=>['file'];
 const extra=async(c,current,o)=>{if(stage++===0){o.onUnavailable('p15obs');return [{asOf:'2026-12-27'}];}o.onInvalid();throw Error('invalid');};
 const first=await readAccountBundle(client('a'),()=>true,{history,extra});
 const next=await readAccountBundle(client('a'),()=>true,{history,extra,resume:first});
 assert.equal(next.ok,false);assert.deepEqual(next.rows,first.rows);assert.deepEqual(next.unavailable,['p15obs']);assert.equal(next.rejected,0);
 await assert.rejects(readAccountBundle(client('b'),()=>true,{history,extra,resume:next}),/changed-account/);
});
