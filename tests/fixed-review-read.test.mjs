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
test('deadline covers a hung response body even if transport ignores abort',async()=>{
 await assert.rejects(readFixedReview(file,{timeout:20,fetcher:async()=>new Response(new ReadableStream({}))}),{name:'AbortError'});
});
test('oversized open stream cancelled before EOF and invalid UTF-8 refused',async()=>{
 let cancelled=false;
 const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(150001));},cancel(){cancelled=true;}});
 await assert.rejects(readFixedReview(file,{fetcher:async()=>new Response(stream)}),{kind:'invalid'});
 assert.equal(cancelled,true);
 await assert.rejects(readFixedReview(file,{fetcher:async()=>new Response(Uint8Array.of(34,255,34))}),{kind:'invalid'});
});
test('split Korean codepoints survive streaming; retry-after is carried to the panel',async()=>{
 const bytes=new TextEncoder().encode('"자료"');
 const body=new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close();}});
 assert.equal(await readFixedReview(file,{fetcher:async()=>new Response(body)}),'자료');
 const now=Date.now();
 await assert.rejects(readFixedReview(file,{fetcher:async()=>new Response('',{status:503,headers:{'Retry-After':'10'}})}),e=>e.waitUntil>=now+10000);
});
