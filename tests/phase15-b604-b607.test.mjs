import test from 'node:test';
import assert from 'node:assert/strict';
import {readExactDocuments} from '../src/market/phase15-account-read.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
const owner='a';
const doc=(key,value)=>({user_id:owner,module:'research_reference',revision:1,document_key:key,payload:{format:'P15_RELEASE_1',file:'DJIA.csv',id:'dow',series:'fixture',kind:'관측',unit:'pt',asOf:'2026-12-28',published:'2026-12-29',url:'https://example.org',value}});
test('missing count cannot certify short response to exact-key lookup',async()=>{
 const seen=[],data=[doc('a',1),doc('b',2)];
 const client={from:()=>({select(){return this},eq(){return this},in(_,keys){this.keys=keys;return this},limit(){
  seen.push(this.keys);return {data:data.filter(d=>this.keys.includes(d.document_key)).slice(0,1)};
 }})};
 assert.deepEqual(await readExactDocuments(client,owner,['a','b','missing'],()=>true),data);
 assert.deepEqual(seen,[['a','b','missing'],['b','missing'],['missing']]);
});
test('missing count on short keyset pages restores all available records, not first page only',async()=>{
 const data=[doc('p15release20261229_z',10),doc('p15release20261229_y',20)],calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({select(){return this},eq(){return this},like(_,p){this.p=p;return this},order(){return this},lt(_,key){this.before=key;return this},range(){
  if(this.p!=='p15release%')return {data:[],count:0};
  calls.push(this.before);
  return {data:data.filter(d=>!this.before||d.document_key<this.before).slice(0,1)};
 }})};
 const rows=await readReleases(client,()=>true,{now:Date.parse('2026-12-30T00:00:00Z')});
 assert.deepEqual(rows.map(r=>r.value),[10,20]);assert.deepEqual(calls,[undefined,data[0].document_key,data[1].document_key]);
});
test('unknown count with broken tail cannot accept earlier partial prefix',async()=>{
 const d=doc('p15release20261229_z',10),unavailable=[];
 const client={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({select(){return this},eq(){return this},like(_,p){this.p=p;return this},order(){return this},lt(_,key){this.before=key;return this},range(){
  if(this.p!=='p15release%')return {data:[],count:0};
  return this.before?{error:{},status:403}:{data:[d]};
 }})};
 assert.deepEqual(await readReleases(client,()=>true,{now:Date.parse('2026-12-30T00:00:00Z'),onUnavailable:(...x)=>unavailable.push(x)}),[]);
 assert.deepEqual(unavailable,[['p15release',{manualOnly:true,httpStatus:403}]]);
});
