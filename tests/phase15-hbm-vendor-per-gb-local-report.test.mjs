import test from 'node:test';import assert from 'node:assert/strict';
import {HBM_VENDOR_RECEIPT,HBM_VENDOR_COORDS,parseHbmVendorReport,createHbmVendorReader} from '../src/market/phase15-hbm-vendor-per-gb-local-report.mjs';
import {renderHbmVendorReport} from '../src/ui/phase15-hbm-vendor-per-gb-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const fixture=()=>({format:'INVESTLAB_HBM3E_VENDOR_PER_GB_V1',recordedAt:HBM_VENDOR_RECEIPT.recordedAt,series:'HBM3E',actualContractDate:null,rows:HBM_VENDOR_COORDS.map((v,i)=>({...v,low:10+i,high:20+i}))});
test('B176 separate vendor and per-Gb dates, source boundaries and quantity',()=>{
 const rows=parseHbmVendorReport(JSON.stringify(fixture()));assert.equal(rows.length,4);assert.deepEqual(rows.map(v=>v.unit),['USD/stack','USD/stack','USD/Gb','USD/Gb']);assert.deepEqual(rows.slice(0,2).map(v=>v.vendor),['SK hynix','Samsung']);assert.equal(rows.filter(v=>v.publisherRangeDirect).length,1);assert.ok(rows.every(v=>!v.originalNumericRangeVerified&&v.actualContractDate===null));
 for(const tweak of [j=>j.rows[0].unit='USD/Gb',j=>j.rows[1].vendor='SK hynix',j=>j.rows[2].actualContractDate='2026-07-12',j=>j.rows[3].originalSourceRead=true,j=>j.rows[0].low=1000,j=>j.rows.reverse(),j=>j.rows[2].source='https://example.com']){
  const j=fixture();tweak(j);assert.throws(()=>parseHbmVendorReport(JSON.stringify(j)));
 }
});
test('B176 exact personal receipt required; cancellation rejects stale response',async()=>{
 const r=createHbmVendorReader();await r.open(new Blob([new Uint8Array(HBM_VENDOR_RECEIPT.bytes)]));assert.equal(r.view().status,'error');let resolve;
 const task=r.open({size:HBM_VENDOR_RECEIPT.bytes,arrayBuffer:()=>new Promise(r=>resolve=r)});r.clear();resolve(new ArrayBuffer(HBM_VENDOR_RECEIPT.bytes));await task;assert.equal(r.view().status,'idle');assert.equal(r.view().data,null);
});
test('B176 four rows grouped by unit, no generated graph or actual contract',()=>{
 const prev=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const d=parseHbmVendorReport(JSON.stringify(fixture()));const root=renderHbmVendorReport({view:()=>({status:'ready',data:d,readAt:'2026-12-29T00:00:00Z',message:'참고'})});assert.equal(descendants(root).filter(x=>x.tag==='h4').length,2);assert.equal(descendants(root).filter(x=>x.tag==='svg').length,0);assert.match(root.textContent,/실제 계약일 미확인/);assert.match(root.textContent,/SK hynix/);assert.match(root.textContent,/Samsung/);assert.match(root.textContent,/국문 원문 미확인/);assert.match(root.textContent,/2차 보고 범위 · 원문 미확인/);assert.equal(descendants(root).filter(x=>x.tag==='a').length,8);}
 finally{globalThis.document=prev;}
});
