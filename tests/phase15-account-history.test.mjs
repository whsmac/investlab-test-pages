import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeRelease,readAccountHistory,readReleases} from '../src/market/phase15-account-history.mjs';
const d={user_id:'a',module:'research_reference',revision:1,document_key:'p15release20261229_test',payload:{format:'P15_RELEASE_1',file:'DJIA.csv',id:'dow',asOf:'2026-12-28',published:'2026-12-29',url:'https://example.org',series:'test',kind:'관측',unit:'pt',value:1}};
test('release identity, series, date and source',()=>{
 assert.equal(decodeRelease(d,'a'),d.payload);
 assert.throws(()=>decodeRelease(d,'b'));
 for(const patch of [{value:null},{id:'sox'},{published:'2026-12-28'},{url:'javascript:void(0)'},{kind:''}])assert.throws(()=>decodeRelease({...d,payload:{...d.payload,...patch}},'a'));
});
test('account changes and incomplete archive fail closed',async()=>{
 let n=0;
 const c={auth:{getUser:async()=>({data:{user:{id:n++?'b':'a'}}})},from(){return this},select(){return this},eq(){return this},in(){return this},like(){return this},order(){return this},range(){return {data:[d]}},limit(){return {data:[]}}};
 await assert.rejects(readReleases(c,()=>true),/계정/);
 await assert.rejects(readAccountHistory(c,()=>true),/계정/);
 await assert.rejects(readAccountHistory(c,()=>false),/계정/);
});
import {observationGroups} from '../src/market/phase15-account-history.mjs';
test('later series isolate source, definitions and conflicts',()=>{
 const a=d.payload,b={...a,asOf:'2026-12-27'};
 assert.deepEqual(observationGroups([a,b,a]),[[b,a]]);
 for(const patch of [{unit:'%'},{series:'other'},{kind:'전망'},{url:'https://example.net'}])assert.deepEqual(observationGroups([a,{...b,...patch}]),[]);
 assert.deepEqual(observationGroups([a,b,{...a,value:2}]),[]);
});
test('legacy realized observations after publication are withheld without rejecting a future forecast target',async()=>{
 const impossible={...d,document_key:'p15release20261229_future',payload:{...d.payload,asOf:'2026-12-30'}};
 const forecast={...impossible,payload:{...impossible.payload,kind:'전망'}};
 assert.throws(()=>decodeRelease(impossible,'a'));
 assert.equal(decodeRelease(forecast,'a'),forecast.payload);
 assert.equal(decodeRelease({...d,payload:{...d.payload,asOf:d.payload.published}},'a').asOf,d.payload.published);
 const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from:()=>({select(){return this},eq(){return this},like(){return this},order(){return this},range(){return {data:[d,impossible],count:2}}})};
 const invalid=[];
 const rows=await readReleases(client,()=>true,{only:['p15release'],now:Date.parse('2026-12-30T00:00:00Z'),onInvalid:prefix=>invalid.push(prefix)});
 assert.deepEqual(rows,[d.payload]);assert.deepEqual(invalid,['p15release']);
});
