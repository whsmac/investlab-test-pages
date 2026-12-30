import test from 'node:test';
import assert from 'node:assert/strict';
import {laggedPair,errorSummary,walkStudy,forwardCheck} from '../src/phase25/owner-walk.mjs';

test('lagged observations reject missing, late and broken pairs and expiry switches',()=>{
 const a='2026-12-21',b='2026-12-22',origin='2026-12-24';
 const map=new Map([[a,{value:3,expiration:'A'}],[b,{value:4,expiration:'A'}]]);
 const read=(credit=false)=>laggedPair(map,a,b,origin,credit);
 assert.equal(read(),1);
 assert.equal(read(true),1);
 for(const changes of [{breakBefore:true},{provisional:true},{sourcePublishedOn:origin},{state:'revision'},{value:null}]){
  map.set(b,{value:4,...changes});
  assert.equal(read(),null);
 }
 map.set(b,{value:4,expiration:'B'});
 assert.equal(read(true),null);
 map.delete(a);
 assert.equal(read(),null);
});
test('mean errors use identical pairs and track ties separately',()=>{
 assert.equal(errorSummary([]),null);
 assert.deepEqual(errorSummary([[4,1],[2,2],[0,1]]),{base:2,test:4/3,better:1,worse:1,tied:1});
});
test('owner session cancellation stops the comparison before accessing data',async()=>{
 assert.equal(await walkStudy(null,{windows:[{}]},()=>false),null);
});
test('sequential choice cannot see its own error, ties use baseline',()=>{
 const past=Array(6).fill({base:2,extra:2,flat:2});
 assert.equal(forwardCheck(past),null);
 const r=forwardCheck([...past,{base:2,extra:1,flat:0},{base:1,extra:4,flat:3}]);
 assert.equal(r.count,2);
 assert.equal(r.expanded,1);
 assert.equal(r.baseline.test,3);
 assert.equal(r.baseline.worse,1);
 assert.equal(r.always.worse,1);
});
