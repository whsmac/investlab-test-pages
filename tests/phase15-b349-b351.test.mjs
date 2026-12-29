import test from 'node:test';
import assert from 'node:assert/strict';
import {readReleases,RELEASE_PREFIXES} from '../src/market/phase15-account-history.mjs';
import {readAccountBundle,createRestoreTask} from '../src/market/phase15-account-restore.mjs';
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
test('automatic retry reads only transient lane, explicit retry reads denied lane, without rereading successful base or releases',async()=>{
 const m=mock(),extraCalls=[],timers=[];let historyCalls=0;
 const history=async()=>{historyCalls++;return ['file'];};
 const extra=(c,current,o)=>{extraCalls.push(o.only);return readReleases(c,current,{...o,now});};
 const task=createRestoreTask(async(current,resume,defer)=>{const b=await readAccountBundle(m.client,current,{history,extra,resume});return {b,scheduled:b.unavailable?.length?defer(b):false};},{delays:[1,2],set:f=>{timers.push(f);return timers.length;},unset:()=>{}});
 const first=await task.run();assert.equal(first.scheduled,true);assert.deepEqual(first.b.manualUnavailable,['p15obs']);assert.deepEqual(first.b.rows,[doc.payload]);
 m.recover();const second=await task.online();assert.deepEqual(extraCalls,[undefined,['p15week']]);assert.equal(second.scheduled,false);assert.deepEqual(second.b.unavailable,['p15obs']);assert.deepEqual(second.b.rows,[doc.payload]);
 assert.equal(task.online(),undefined);m.allow();const third=await task.retryNow();
 assert.equal(third.b.unavailable,undefined);assert.deepEqual(extraCalls,[undefined,['p15week'],['p15obs']]);assert.equal(historyCalls,1);assert.equal(third.b.files,undefined);assert.deepEqual(third.b.rows,[doc.payload]);
});
test('account change during explicit retry cannot reuse any cached release data',async()=>{
 const m=mock(),history=async()=>['file'],extra=(c,current,o)=>readReleases(c,current,{...o,now});
 const first=await readAccountBundle(m.client,()=>true,{history,extra});m.change();
 await assert.rejects(readAccountBundle(m.client,()=>true,{history,extra,resume:first}),/changed-account/);
});
