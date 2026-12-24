import test from 'node:test';
import assert from 'node:assert/strict';
import {readFixedReview} from '../src/ui/fixed-review-read.mjs';
const file='./research/model-review.json';
test('a temporary gateway failure retries only the same report once',async()=>{
 const calls=[];
 const value=await readFixedReview(file,{fetcher:async(path,options)=>{
  calls.push(path);assert.equal(options.credentials,'omit');
  return calls.length===1?new Response('',{status:502}):Response.json({ok:true});
 }});
 assert.deepEqual(value,{ok:true});assert.deepEqual(calls,[file,file]);
});
test('repeated outage stops after the second response',async()=>{
 let n=0;
 await assert.rejects(readFixedReview(file,{fetcher:async()=>{n++;return new Response('',{status:504});}}));
 assert.equal(n,2);
});
test('source prices, unpublished reports, retry-after and damaged contents are never retried',async()=>{
 for(const [path,r,n] of [
  ['./research/public-price-history.json',null,0],
  [file,new Response('',{status:404}),1],
  [file,new Response('',{status:503,headers:{'Retry-After':'60'}}),1],
  [file,new Response('{'),1],
  ['./research/forward-review.json',new Response(' '.repeat(30001)),1]
 ]){
  let calls=0;
  await assert.rejects(readFixedReview(path,{fetcher:async()=>{calls++;return r;}}));
  assert.equal(calls,n);
 }
});
test('timeout aborts a pending read',async()=>{
 await assert.rejects(readFixedReview(file,{timeout:10,fetcher:(_,o)=>new Promise((resolve,reject)=>{
  o.signal.addEventListener('abort',()=>reject(o.signal.reason));
 })}),{name:'AbortError'});
});
