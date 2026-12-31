import test from 'node:test';
import assert from 'node:assert/strict';
import {changeReview} from '../scripts/phase25-change-review.mjs';
import * as dashboard from '../src/market/phase15-dashboard-reference.mjs';
import * as follow from '../src/market/phase15-use-followup.mjs';
import {MEMORY_SPOT as spot} from '../src/market/phase15-memory-spot-reference.mjs';

const day='2026-12-29';
function review(id,changeAudit,card={},reference={},sessions=[]){
 return changeReview({id,changeAudit,reference,comparison:{}},card,{dashboard,follow,spot,sessions},day);
}
test('use the actual forecast pair even when the release has a newer value',()=>{
 const points=[{date:'2026-12-28',value:4.85},{date:day,value:4.85},{date:'2026-12-30',value:4.83}];
 const pair={old:points[0].date,period:day,before:4.85,after:4.85,valueUnit:'%',amount:0,unit:'bp'};
 const card={points,unit:'%'};
 assert.match(review('us2y',pair,card)[0],/두 관측값/);
 for(const patch of [{unit:'%'},{amount:1},{before:4.84,amount:1}]){
  assert.throws(()=>review('us2y',{...pair,...patch},card),/불일치/);
 }
 assert.throws(()=>review('us2y',pair,{...card,points:[...points,points[0]]}),/불일치/);
});
test('PCE compares the published one-decimal rates, and VIX stays retrospective',()=>{
 const pce={old:'2026-10',period:'2026-11',before:3.9,after:3.8,valueUnit:'%',amount:-0.1,unit:'%p'};
 assert.match(review('pce_headline',pce)[0],/일치/);
 const vix={old:day,period:'2026-12-30',before:15.55,after:16.82,valueUnit:'점',unit:'점',amount:1.27};
 assert.match(review('vix',vix,{unit:'점'}).at(-1),/이후/);
});
test('DRAM uses the published session change without inventing a previous quote',()=>{
 const ref={date:'2026-12-29T18:10:00+08:00',display:'49.141 USD',url:spot.url};
 const change={amount:-0.05,unit:'%'};
 assert.equal(review('dram_price',change,{},ref)[2],undefined);
 assert.throws(()=>review('dram_price',{...change,amount:-1.38},{},ref),/불일치/);
});

import {compareReference} from '../scripts/phase25-reference-match.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
test('crypto web display cannot replace an API observation or its source',()=>{
 const id='fear_greed',reference=trackerReference(id,null,null,day);
 const mood=follow.SENTIMENT_PUBLIC[id];
 assert.equal(compareReference({id,reference},day,{follow}).value,mood.value);
 for(const patch of [{value:0},{sourceUrl:mood.url},{date:mood.date}]){
  const points=mood.points.map((p,i)=>i===0?{...p,...patch}:p);
  const changed={SENTIMENT_PUBLIC:{[id]:{...mood,points}}};
  assert.throws(()=>compareReference({id,reference},day,{follow:changed}),/확인 필요/);
 }
});

test('목표 범위는 결정문과 효력일 전후 양쪽 금리가 모두 일치해야 한다',async()=>{
 const {policyMove}=await import('../src/phase25/public-history-reference.mjs');
 const ref=dashboard.dashboardReference({id:'fed_target_range'},'1Y');
 const {a,b,amount}=policyMove(ref,day);
 assert.equal(amount,25);
 assert.equal(a.date,'2026-12-09');
 assert.equal(b.date,'2026-12-10');
 assert.equal(policyMove(ref,a.date),null);
 for(const rows of [[a,a,b],[{...a,date:'2026-12-08'},b],[a,{...b,estimated:true}],
  [{...a,value:{...a.value,upper:4.1}},b],[{...a,value:{...a.value,lower:3.7}},b]])
  assert.equal(policyMove(ref,day,rows),null);
});
