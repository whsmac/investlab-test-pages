import test from 'node:test';
import assert from 'node:assert/strict';
import {readAccountHistory,HistoryAccessError} from '../src/market/phase15-account-history.mjs';
import {readAccountBundle,createRestoreTask} from '../src/market/phase15-account-restore.mjs';
const client=owner=>({auth:{getUser:async()=>({data:{user:{id:owner}}})}});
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
test('manual archive error does not discard independent release records; auto retry skips archive',async()=>{
 let historyCalls=0,allow=false,releasesReady=false;const extraCalls=[];
 const history=async()=>{historyCalls++;if(!allow)throw new HistoryAccessError();return ['verified-file-fixture'];};
 const extra=async(c,current,o)=>{extraCalls.push(o.only);if(!releasesReady)o.onUnavailable('p15obs');return o.only?[]:[{asOf:'2026-12-28'}];};
 const task=createRestoreTask(async(current,resume,defer)=>{const b=await readAccountBundle(client('a'),current,{history,extra,resume});return {b,retry:b.unavailable?.length?defer(b):false};},{set:()=>1,unset:()=>{}});
 const first=await task.run();assert.deepEqual(first.b.unavailable,['history','p15obs']);assert.deepEqual(first.b.manualUnavailable,['history']);assert.equal(first.b.rows.length,1);assert.equal(first.retry,true);
 releasesReady=true;const auto=await task.online();assert.equal(auto.b.files,undefined);assert.equal(historyCalls,1);assert.deepEqual(extraCalls,[undefined,['p15obs']]);assert.deepEqual(auto.b.unavailable,['history']);assert.equal(auto.retry,false);
 allow=true;const manual=await task.retryNow();assert.deepEqual(manual.b.files,['verified-file-fixture']);assert.equal(historyCalls,2);assert.equal(extraCalls.length,2);assert.equal(manual.b.rows.length,1);assert.equal(manual.b.unavailable,undefined);
});
