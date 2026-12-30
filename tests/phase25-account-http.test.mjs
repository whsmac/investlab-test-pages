import test from 'node:test';
import assert from 'node:assert/strict';
import {readPage,readIdentity,IdentityTransportError} from '../src/market/phase15-account-read.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
const at=new Date('2026-12-29T23:59:00.000Z');
const fault=status=>Object.assign(new Error('adapter rejection'),{response:{status}});
test('ordinary HTTP rejections follow the existing bounded retry and explicit access path',async()=>{
 let calls=0;
 const out=await readPage(async()=>{if(++calls===1)throw fault(503);return {data:['ok']};},()=>true);
 assert.deepEqual(out.data,['ok']);assert.equal(calls,2);
 calls=0;
 const client={auth:{getUser:async()=>{calls++;throw fault(403);}}};
 const denied=await readIdentity(client,()=>true);
 assert.equal(denied.status,403);assert.equal(calls,1);
 calls=0;client.auth.getUser=async()=>{calls++;throw fault(503);};
 await assert.rejects(readIdentity(client,()=>true),IdentityTransportError);assert.equal(calls,2);
 await assert.rejects(readPage(async()=>{throw Error('unexpected programming error');},()=>true),/unexpected programming error/);
});
test('thrown HTTP failures leave unrelated account release lanes available',async()=>{
 const counts={},unavailable=[];
 const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from:()=>({select(){return this},eq(){return this},like(_,p){this.p=p;return this},order(){return this},range(){
  counts[this.p]=(counts[this.p]??0)+1;
  if(this.p==='p15release%')throw fault(503);
  if(this.p==='p15obs%')throw fault(402);
  return {data:[],count:0};
 }})};
 assert.deepEqual(await readReleases(client,()=>true,{now:+at,onUnavailable:(...x)=>unavailable.push(x)}),[]);
 assert.deepEqual(unavailable,[['p15release',{manualOnly:false,httpStatus:503}],['p15obs',{manualOnly:true,httpStatus:402}]]);
 assert.equal(counts['p15release%'],2);assert.equal(counts['p15obs%'],1);assert.equal(counts['p15inventory%'],1);
});
test('returned network TypeError uses the same bounded retry as a rejected request',async()=>{
 let calls=0;
 const out=await readPage(async()=>++calls===1?{error:new TypeError('network')}:{data:['ok']},()=>true);
 assert.deepEqual(out.data,['ok']);assert.equal(calls,2);
 calls=0;
 const client={auth:{getUser:async()=>{calls++;return {status:200,error:new TypeError('network'),data:{user:{id:'stale'}}};}}};
 await assert.rejects(readIdentity(client,()=>true),IdentityTransportError);assert.equal(calls,2);
 calls=0;
 client.auth.getUser=async()=>{calls++;return {status:0,error:Object.assign(new TypeError('access'),{status:403})};};
 const denied=await readIdentity(client,()=>true);assert.equal(denied.error.status,403);assert.equal(calls,1);
 calls=0;await readPage(async()=>{calls++;return {error:new Error('malformed response')};},()=>true);assert.equal(calls,1);
});
