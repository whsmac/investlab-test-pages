import test from 'node:test';
import assert from 'node:assert/strict';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {createRestoreTask,readAccountBundle,restoreCompletion} from '../src/market/phase15-account-restore.mjs';
const at=Date.parse('2026-12-30T00:00:00Z');
const doc=(key,value)=>({user_id:'a',module:'research_reference',revision:1,document_key:'p15release20261229_'+key,payload:{format:'P15_RELEASE_1',file:'DJIA.csv',id:'dow',asOf:'2026-12-28',published:'2026-12-29',url:'https://example.org',series:'test',kind:'관측',unit:'pt',value}});
function mock(){
 let fail=true,owner='a';const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({
  select(){return this},eq(){return this},order(){return this},like(_,prefix){this.prefix=prefix.slice(0,-1);return this},lt(_,before){this.before=before;return this},range(){
   calls.push([this.prefix,this.before??null]);
   if(this.prefix==='p15release'){
    if(!this.before)return {data:[doc('z',3)],count:2};
    return fail?{data:[doc('y',2)],count:2}:{data:[doc('y',2)],count:1};
   }
   if(this.prefix==='p15obs'&&owner==='b')return {data:[{...doc('foreign',5),user_id:'b'}],count:1};
   return {data:[],count:0};
  }
 })};return {client,calls,recover:()=>{fail=false;},change:()=>{owner='b';}};
}
test('count mismatch after first page retains no prefix slice and reads other prefixes',async()=>{
 const m=mock(),unavailable=[];
 const rows=await readReleases(m.client,()=>true,{now:at,onUnavailable:(...a)=>unavailable.push(a)});
 assert.deepEqual(rows,[]);assert.deepEqual(unavailable,[['p15release',{manualOnly:true,httpStatus:null,reason:'page-format'}]]);
 assert.ok(m.calls.some(([k])=>k==='p15inventory'));
 await assert.rejects(readReleases(m.client,()=>true,{now:at}),/페이지/);
});
test('partial page failure is scoped manual retry without base or other prefix reread',async()=>{
 const m=mock();let historyCalls=0;
 const history=async()=>{historyCalls++;return ['fixture'];};
 const extra=(c,current,o)=>readReleases(c,current,{...o,now:at});
 const task=createRestoreTask(async(current,resume,defer)=>{
  const b=await readAccountBundle(m.client,current,{history,extra,resume});return {b,auto:b.unavailable?.length?defer(b):false};
 },{set:()=>assert.fail(),unset:()=>{}});
 const a=await task.run();assert.equal(a.auto,false);assert.deepEqual(a.b.manualUnavailable,['p15release']);assert.deepEqual(a.b.pageFormatUnavailable,['p15release']);
 assert.equal(a.b.rows.length,0);
 assert.equal(restoreCompletion({status:'complete',openedGroups:37,openedFiles:39,selectedCount:41,unknownCount:0,duplicateCount:0},a.b),'일부 미복원');
 const n=m.calls.length;m.recover();const next=await task.retryNow();assert.equal(next.b.rows.length,2);assert.equal(next.b.unavailable,undefined);assert.equal(historyCalls,1);
 assert.deepEqual(m.calls.slice(n),[['p15release',null],['p15release','p15release20261229_z']]);
});
test('different owner cannot use format-failure retry ticket',async()=>{
 const m=mock(),history=async()=>['fixture'],extra=(c,current,o)=>readReleases(c,current,{...o,now:at});
 const a=await readAccountBundle(m.client,()=>true,{history,extra});m.change();
 await assert.rejects(readAccountBundle(m.client,()=>true,{history,extra,resume:a}),/changed-account/);
});
