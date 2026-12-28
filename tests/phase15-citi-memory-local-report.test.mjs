import test from 'node:test';import assert from 'node:assert/strict';
import {CITI_MEMORY_BASIS as B,CITI_MEMORY_RECEIPT as R,CITI_MEMORY_COORDS as C,parseCitiMemory,createCitiMemoryReader} from '../src/market/phase15-citi-memory-local-report.mjs';
import {renderCitiMemory} from '../src/ui/phase15-citi-memory-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// All fixture percentages synthetic: source facts reside only in the private receipt.
const fixture=()=>({...B,retrievedOn:R.retrievedOn,recordedAt:R.recordedAt,rows:C.map((c,i)=>({...c,priorForecastPct:20+i,revisedForecastPct:-20+i}))});
test('B183 validates all eight distinct product/target quarters, prior/revised separate, no invented memo date',()=>{
 const r=parseCitiMemory(JSON.stringify(fixture()));assert.equal(r.length,8);assert.equal(new Set(r.map(v=>v.product+'@'+v.quarter)).size,8);assert.equal(B.currentMemoDate,null);assert.equal(B.priorMemoDate,null);
 for(const edit of [x=>x.rows[1].quarter='2027-Q1',x=>x.rows[1].product='server_ddr5',x=>x.rows.reverse(),x=>x.rows[0].priorForecastPct=null,x=>x.rows[0].revisedForecastPct=-101,x=>x.provider='TrendForce',x=>x.currentMemoDate='2026-12-17',x=>x.unit='USD',x=>x.classification='actual']){const v=fixture();edit(v);assert.throws(()=>parseCitiMemory(JSON.stringify(v)));}
});
test('B183 exact private SHA required and clear cancels pending open',async()=>{
 const rd=createCitiMemoryReader({now:()=>new Date('2026-12-29T12:00:00Z')}),b=new Uint8Array(R.bytes);
 await rd.open(new Blob([b]));assert.equal(rd.view().status,'error');assert.equal(rd.summary(),null);
 let finish;const pending=rd.open({size:R.bytes,arrayBuffer:()=>new Promise(r=>finish=r)});rd.clear();finish(b.buffer);await pending;assert.equal(rd.view().status,'idle');
});
test('B183 independent projected quarter tables and signed charts, no official cell substitution',()=>{
 const rows=parseCitiMemory(JSON.stringify(fixture())),reader={view:()=>({status:'ready',rows,message:'synthetic',readAt:'test'})};
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const a=renderCitiMemory(reader),b=renderCitiMemory(reader,{band:true});
  for(const n of [a,b]){assert.match(n.textContent,/실측\/공식 갱신\/정식 수용 아님/);assert.match(n.textContent,/2027 Q2 미공개 수치 대체 금지/);assert.match(n.textContent,/원메모 작성일·발행일 미확인/);}
  assert.equal(descendants(a).filter(n=>n.tag==='table').length,2);assert.equal(descendants(a).filter(n=>n.tag==='tr').length,10);assert.match(a.textContent,/-40/);assert.equal(descendants(b).filter(n=>n.tag==='svg').length,2);assert.equal(descendants(b).filter(n=>n.tag==='rect').length,16);assert.match(b.textContent,/0% 기준선/);
 }finally{globalThis.document=old;}
});
