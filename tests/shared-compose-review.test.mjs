import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedComposeReview} from '../src/analysis/shared-compose-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const draft=(kind='research')=>({request_id:id(1),entry_kind:kind,title:'검토',body:'합성 본문',topic:'other',ticker:null,source_module:'13',published_date:null,parent_ids:[]});
test('preview is isolated and no publication without explicit consent',async()=>{
 const c=createSharedComposeReview();const d=draft();const p=c.stage(d);p.body='changed';d.body='changed';
 let calls=0;const publish=async x=>{calls++;assert.equal(x.body,'합성 본문');return {status:'confirmed'};};
 await assert.rejects(()=>c.submit({publish}));assert.equal(calls,0);
 assert.equal((await c.submit({consent:true,publish})).status,'confirmed');assert.equal(calls,1);
 await assert.rejects(()=>c.submit({consent:true,publish}));
});
test('linked preview and publication preserve same parent and request identity',async()=>{
 const c=createSharedComposeReview(),parent={id:id(2),entry_kind:'research'};
 assert.deepEqual(c.stage(draft('feedback'),{parent}).parent_ids,[id(2)]);
 parent.id=id(3);
 const result=await c.submit({consent:true,publish:async(d,scope)=>{assert.equal(d.request_id,id(1));assert.equal(scope.parent.id,id(2));assert.equal(scope.consent,true);return {status:'confirmed'};}});
 assert.equal(result.status,'confirmed');
});
test('input change invalidates prior preview',async()=>{const c=createSharedComposeReview();c.stage(draft());c.invalidate();await assert.rejects(()=>c.submit({consent:true,publish:()=>{throw Error('must not publish');}}));});
test('concurrent submit blocked and account invalidation discards delayed result',async()=>{
 let active=true,release;const c=createSharedComposeReview({isCurrent:()=>active});c.stage(draft());const pending=c.submit({consent:true,publish:()=>new Promise(r=>release=r)});
 await assert.rejects(()=>c.submit({consent:true,publish:()=>null}));assert.throws(()=>c.stage(draft()));active=false;release({status:'confirmed'});
 assert.deepEqual(await pending,{status:'uncertain',requestId:id(1)});assert.throws(()=>c.stage(draft()));
});
test('lost response is uncertain and never retried automatically',async()=>{const c=createSharedComposeReview();c.stage(draft());let calls=0;const publish=()=>{calls++;throw Error('lost');};assert.deepEqual(await c.submit({consent:true,publish}),{status:'uncertain',requestId:id(1)});await assert.rejects(()=>c.submit({consent:true,publish}));assert.equal(calls,1);});

test('uncertain publication blocks fresh preview even after invalidation',async()=>{const c=createSharedComposeReview();c.stage(draft());await c.submit({consent:true,publish:()=>({status:'uncertain',requestId:id(1)})});c.invalidate();assert.throws(()=>c.stage({...draft(),request_id:id(2)}),/이전 등록 결과 확인 필요/);});
