import test from 'node:test';import assert from 'node:assert/strict';
import {HY_BOUNDARY_RECEIPT,HY_BOUNDARY_SOURCES,parseHyBoundaryReport,createHyBoundaryReader} from '../src/market/phase15-hy-boundary-local-report.mjs';
import {renderHyBoundaryReport} from '../src/ui/phase15-hy-boundary-local-report-ui.mjs';
import {Node} from './helpers/phase15-dom-fixture.mjs';
const fixture=()=>({format:'INVESTLAB_HY_OAS_BOUNDARY_REPORTS_V1',retrievedOn:HY_BOUNDARY_RECEIPT.retrievedOn,recordedAt:HY_BOUNDARY_RECEIPT.recordedAt,series:'BAMLH0A0HYM2',unit:'%',classification:'reported-observation',rows:HY_BOUNDARY_SOURCES.map((r,i)=>({...r,value:i?4.15:4.07}))});
test('B168 same-series two public report coordinates and bp calculation, no continuous period',()=>{
 const v=parseHyBoundaryReport(JSON.stringify(fixture()));assert.equal(v.changeBp,8);assert.equal(v.target,'2023-12-24');assert.equal(v.exactContinuous,false);assert.equal(v.rows[0].publicationDate,null);assert.equal(v.rows[1].publicationDate,'2026-12-25');
});
test('B168 rejects swapped dates, differing source, unit or unknown estimates',()=>{
 for(const tweak of [j=>j.rows.reverse(),j=>j.rows[0].source='other',j=>j.unit='bp',j=>j.classification='estimated',j=>j.rows[0].value=null,j=>j.rows[0].publicationDate='2023-12-22']){
  const j=fixture();tweak(j);assert.throws(()=>parseHyBoundaryReport(JSON.stringify(j)));
 }
});
test('B168 reader rejects nonreceipt bytes, clear erases and cancellation discards late data',async()=>{
 const r=createHyBoundaryReader(),blob=new Blob([new Uint8Array(HY_BOUNDARY_RECEIPT.bytes)]);await r.open(blob);assert.equal(r.view().status,'error');assert.equal(r.view().data,null);r.clear();assert.equal(r.view().status,'idle');
 let done;const run=r.open({size:HY_BOUNDARY_RECEIPT.bytes,arrayBuffer:()=>new Promise(res=>done=res)});r.clear();done(new ArrayBuffer(HY_BOUNDARY_RECEIPT.bytes));await run;assert.equal(r.view().status,'idle');assert.equal(r.view().data,null);
});
test('B168 view displays both dates, publication type and separate reference calculation, no official or continuous claim',()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const data=parseHyBoundaryReport(JSON.stringify(fixture())),r={view:()=>({status:'ready',message:'참고판',readAt:'2026-12-29T00:00:00Z',data})};const dom=renderHyBoundaryReport(r);assert.match(dom.textContent,/2023-12-22.*4\.07%.*공표일 미확인/);assert.match(dom.textContent,/2026-12-24.*4\.15%.*공표판 2026-12-25/);assert.match(dom.textContent,/\+8 bp/);assert.match(dom.textContent,/공식 3년 시계열·기간 변화·현재값·정기 갱신·수용 판정으로 승격하지 않음/);}finally{globalThis.document=old;}
});
