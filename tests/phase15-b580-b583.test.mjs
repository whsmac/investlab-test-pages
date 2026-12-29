import test from 'node:test';
import assert from 'node:assert/strict';
import {readAccountBundle} from '../src/market/phase15-account-restore.mjs';
import {readReleases,HistoryIdentityError} from '../src/market/phase15-account-history.mjs';
const now=Date.parse('2026-12-30T00:00:00Z');
const valid={user_id:'a',module:'research_reference',revision:1,document_key:'p15release20261229_z',payload:{format:'P15_RELEASE_1',file:'DJIA.csv',id:'dow',asOf:'2026-12-28',published:'2026-12-29',url:'https://example.org',series:'fixture',kind:'관측',unit:'pt',value:10}};
function fixture(){
 let mode='partial',owner='a';const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({
 select(){return this},eq(){return this},like(_,prefix){this.prefix=prefix.slice(0,-1);return this},order(){return this},range(){
 calls.push(this.prefix);
 if(this.prefix==='p15release')return {data:[valid],count:1};
 if(this.prefix==='p15obs'){
  if(mode==='partial')return {error:{},status:403};
  if(mode==='foreign')return {data:[{...valid,user_id:'b',document_key:'p15obs_test'}],count:1};
  if(mode==='module')return {data:[{...valid,module:'wrong',document_key:'p15obs_test'}],count:1};
 }
 return {data:[],count:0};
 }})};
 return {client,calls,set:x=>{mode=x;},owner:x=>{owner=x;}};
}
const opts={history:async()=>['fixture'],extra:(c,current,o)=>readReleases(c,current,{...o,now})};
for(const mode of ['foreign','module'])test('foreign '+mode+' aborts whole restore and revokes retry ticket',async()=>{
 const m=fixture();
 const first=await readAccountBundle(m.client,()=>true,opts);
 assert.equal(first.rows.length,1);assert.deepEqual(first.unavailable,['p15obs']);
 m.set(mode);
 await assert.rejects(readAccountBundle(m.client,()=>true,{...opts,resume:first}),/changed-account/);
 await assert.rejects(readReleases(m.client,()=>true,{now}),HistoryIdentityError);
 m.set('good');const count=m.calls.length;
 await assert.rejects(readAccountBundle(m.client,()=>true,{...opts,resume:first}),/changed-account/);
 assert.equal(m.calls.length,count);
 const fresh=await readAccountBundle(m.client,()=>true,opts);
 assert.equal(fresh.rows.length,1);assert.equal(fresh.unavailable,undefined);
});
test('owner switch and return cannot reuse prior partial ticket',async()=>{
 const m=fixture();const first=await readAccountBundle(m.client,()=>true,opts);
 m.owner('b');await assert.rejects(readAccountBundle(m.client,()=>true,{...opts,resume:first}),/changed-account/);
 m.owner('a');m.set('good');await assert.rejects(readAccountBundle(m.client,()=>true,{...opts,resume:first}),/changed-account/);
});
