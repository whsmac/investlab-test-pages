import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalCumulativeCompare,CUMULATIVE_COMPARE_FORMAT} from '../src/market/phase15-local-cumulative-compare.mjs';
import {renderLocalCumulativeCompare} from '../src/ui/phase15-local-cumulative-compare-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const fact={id:'dram_price',label:'합성 현물',source:'합성 보도',unit:'USD',kind:'reported-spot',target:null,asOf:'2026-12-24',sourceDate:null,dateKind:'발표일 미확인',url:'https://example.test/report',values:[123]};
const now=()=>new Date('2026-12-28T12:00:00Z');
const json=rows=>JSON.stringify({format:CUMULATIVE_COMPARE_FORMAT,rows});
const file=s=>({size:s.length,text:async()=>s});
test('local compare requires private restore, reads file once, shows only statuses and no raw prices',async()=>{
 let state={ready:false,epoch:1,items:new Map(),supplemental:[]},reads=0;
 const reader=createLocalCumulativeCompare({getExisting:()=>state,now});
 const raw=json([fact]);const selected={size:raw.length,text:async()=>{reads++;return raw;}};
 await reader.open(selected);assert.equal(reads,0);assert.equal(reader.view().status,'error');
 state={...state,ready:true,supplemental:[fact]};await reader.open(selected);
 const view=reader.view();assert.equal(reads,1);assert.equal(view.status,'ready');assert.equal(view.result.counts['same-value'],1);
 assert.equal(view.result.formalResult,null);assert.equal(view.result.formalAccepted,0);assert.ok(!JSON.stringify(view).includes('"values"'));
 reader.clear();assert.equal(reader.view().result,null);
});
test('session changes and pending cancel prevent late comparison results; invalid/future files fail safely',async()=>{
 let state={ready:true,epoch:1,items:new Map(),supplemental:[fact]},resolve;
 const reader=createLocalCumulativeCompare({getExisting:()=>state,now});
 const pending=new Promise(r=>resolve=r),result=reader.open({size:20,text:()=>pending});
 state={...state,epoch:2};reader.clear({notify:false});resolve(json([fact]));await result;
 assert.equal(reader.view().status,'idle');
 await reader.open(file('{"rows":[]}'));assert.equal(reader.view().status,'error');
 await reader.open(file(json([{...fact,asOf:'2026-12-29'}])));assert.equal(reader.view().result.uncomparable.length,1);
 assert.equal(reader.view().result.counts['same-value'],0);
});
test('a late file failure cannot publish into a replaced or unavailable restore snapshot',async()=>{
 let state={ready:true,epoch:1,items:new Map(),supplemental:[fact]},reject;
 const reader=createLocalCumulativeCompare({getExisting:()=>state,now});
 for(const replacement of [{ready:true,epoch:2},{ready:false,epoch:2}]){
  state={...state,ready:true};
  const pending=reader.open({size:20,text:()=>new Promise((_,r)=>reject=r)});
  state={...state,...replacement};reject(Error('fixture'));await pending;
  assert.equal(reader.view().status,'idle');assert.equal(reader.view().result,null);
 }
 state={...state,ready:true};
 await reader.open({size:20,text:async()=>{throw Error('fixture');}});
 assert.equal(reader.view().status,'error');
});
test('comparison panel is disabled before owner restore, result counts separate from 354, no values or upload control',async()=>{
 const reader=createLocalCumulativeCompare({getExisting:()=>({ready:true,epoch:1,items:new Map(),supplemental:[fact]}),now});
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{
  const target=new Node('div');renderLocalCumulativeCompare(target,reader);
  assert.equal(descendants(target).find(x=>x.textContent==='일괄 대조').disabled,true);
  await reader.open(file(json([fact])));renderLocalCumulativeCompare(target,reader,{ready:true});
  assert.match(target.textContent,/동일 기준값 일치 1좌표/);assert.match(target.textContent,/공식 354칸과 별도/);
  assert.ok(!target.textContent.includes('123 USD'));assert.ok(!descendants(target).some(x=>x.tag==='form'));
  assert.equal(descendants(target).filter(x=>x.type==='file').length,1);
 }finally{globalThis.document=old;}
});
test('B138 only exception coordinates, date/metadata and bounded page; filter and clear do not emit prices',async()=>{
 const tracker=Array.from({length:35},(_,i)=>({...fact,asOf:'2026-11-'+String(i%28+1).padStart(2,'0'),source:'합성-'+i,values:[876543]}));
 const counterpart={...tracker[0],source:'별도 합성 제공처'};
 const reader=createLocalCumulativeCompare({getExisting:()=>({ready:true,epoch:1,items:new Map(),supplemental:[counterpart]}),now});
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{
  await reader.open(file(json(tracker)));const target=new Node('div');renderLocalCumulativeCompare(target,reader,{ready:true});
  assert.match(target.textContent,/동일 날짜·기준 차이 후보/);assert.match(target.textContent,/대조 후보의 기준 차이: 출처/);
  assert.match(target.textContent,/1 \/ 2쪽/);assert.ok(!target.textContent.includes('876543'));
  const next=descendants(target).find(x=>x.textContent==='다음');next.onclick();assert.match(target.textContent,/2 \/ 2쪽/);
  const status=descendants(target).filter(x=>x.tag==='select')[1];status.value='basis-gap';status.onchange();
  assert.match(target.textContent,/1 \/ 1쪽 · 1기록/);
  reader.clear();renderLocalCumulativeCompare(target,reader,{ready:true});assert.ok(!target.textContent.includes('대조 후보의 기준 차이'));
 }finally{globalThis.document=old;}
});
