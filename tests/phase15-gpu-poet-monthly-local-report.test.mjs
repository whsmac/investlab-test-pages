import test from 'node:test';import assert from 'node:assert/strict';
import {GPU_POET_MONTHLY_RECEIPT as R,GPU_POET_MONTHLY_BASIS as B,GPU_POET_MONTHLY_COORDS as C,parseGpuPoetMonthly,createGpuPoetMonthlyReader,gpuPoetMonthlyWindow} from '../src/market/phase15-gpu-poet-monthly-local-report.mjs';
import {renderGpuPoetMonthly} from '../src/ui/phase15-gpu-poet-monthly-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic prices only; actual personal snapshot verified outside repo.
const fixture=()=>({...B,retrievedOn:R.retrievedOn,recordedAt:R.recordedAt,rows:C.map((c,i)=>({...c,summaryUsd:20000+i*10,minDayUsd:10000+i*10,maxDayUsd:30000+i*10}))});
test('B182 12 month target coordinates, 11 completed calendar months and one partial reported listing period, no daily dates',()=>{
 const rows=parseGpuPoetMonthly(JSON.stringify(fixture()));assert.equal(rows.length,12);assert.equal(rows.filter(v=>v.status==='ended-month').length,11);assert.equal(rows.at(-1).status,'partial-month');assert.ok(rows.every(r=>r.publicationDate===null&&r.observationDay===null));
 for(const edit of [x=>x.product='H100 SXM',x=>x.capacityGB=94,x=>x.unit='USD/hour',x=>x.rows.at(-1).status='ended-month',x=>x.rows[2].observationDay='2026-03-31',x=>x.rows[2].summaryUsd=50000,x=>x.rows[2].minDayUsd=null,x=>x.rows[2].url='https://example.test',x=>x.rows.reverse()]){const x=fixture();edit(x);assert.throws(()=>parseGpuPoetMonthly(JSON.stringify(x)));}
 assert.deepEqual(['1d','1w','1m','6m','1y','3y'].map(p=>gpuPoetMonthlyWindow(rows,p).rows.length),[0,0,1,6,12,12]);assert.ok(['1d','1w','1m','6m','1y','3y'].every(p=>gpuPoetMonthlyWindow(rows,p).completePeriod===false));
});
test('B182 exact personal file required before pricing; release cancels pending open',async()=>{
 const rd=createGpuPoetMonthlyReader({now:()=>new Date('2026-12-29T00:00:00Z')}),b=new Uint8Array(R.bytes);
 await rd.open(new Blob([b]));assert.equal(rd.view().status,'error');assert.equal(rd.summary(),null);
 let finish;const pending=rd.open({size:R.bytes,arrayBuffer:()=>new Promise(r=>finish=r)});rd.clear();finish(b.buffer);await pending;assert.equal(rd.view().status,'idle');assert.equal(rd.summary(),null);
});
test('B182 month-only range chart with partial-month distinction and individual report links; daily and weekly no graph',()=>{
 const rows=parseGpuPoetMonthly(JSON.stringify(fixture())),reader={view:()=>({status:'ready',rows,message:'test',readAt:'synthetic'})};
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{for(const [p,count] of [['1d',0],['1w',0],['1m',1],['6m',6],['1y',12],['3y',12]]){const n=renderGpuPoetMonthly(reader,p);assert.match(n.textContent,/체결가 아님/);assert.match(n.textContent,/공표|발표일/);assert.equal(descendants(n).filter(x=>x.tag==='circle').length,count);if(count){assert.ok(descendants(n).some(x=>x.tag==='svg'));assert.match(n.textContent,/부분월 추정\(보고\)/);}else assert.match(n.textContent,/일별·주별 원표 없음/);}}
 finally{globalThis.document=old;}
});
