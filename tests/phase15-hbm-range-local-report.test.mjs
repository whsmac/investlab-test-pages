import test from 'node:test';import assert from 'node:assert/strict';
import {HBM_RANGE_RECEIPT as r,HBM_RANGE_SOURCES,parseHbmRangeReport,createHbmRangeReader} from '../src/market/phase15-hbm-range-local-report.mjs';
import {renderHbmRangeReport} from '../src/ui/phase15-hbm-range-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic bounds, not source values.
const fixture=()=>({format:'INVESTLAB_HBM_REPORTED_RANGES_V1',retrievedOn:r.retrievedOn,recordedAt:r.recordedAt,classification:'press-reported-approximate-ranges',rows:HBM_RANGE_SOURCES.map(s=>({...s,asOf:null,basis:'synthetic sample',lower:1,upper:2}))});
test('B154 reported ranges keep original currency and source product; reject invented specification, dates or changed bounds order',()=>{
 assert.equal(parseHbmRangeReport(JSON.stringify(fixture())).length,2);
 for(const change of [j=>j.rows[0].currency='KRW',j=>j.rows[0].capacityGB=36,j=>j.rows[1].layers=12,j=>j.rows[1].asOf='2026-08-31',j=>j.rows[1].lower=3,j=>j.rows[1].upper=null]){
  const j=fixture();change(j);assert.throws(()=>parseHbmRangeReport(JSON.stringify(j)));
 }
});
test('B154 exact personal edition only; no graph, FX conversion or claim of settled contract',async()=>{
 const r0=createHbmRangeReader(),b=new Uint8Array(r.bytes);await r0.open({size:b.length,arrayBuffer:async()=>b.buffer});assert.equal(r0.view().status,'error');assert.equal(r0.summary(),null);r0.clear();
 const rows=parseHbmRangeReport(JSON.stringify(fixture())),reader={view:()=>({status:'ready',rows,readAt:'test',message:'synthetic'})},old=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderHbmRangeReport(reader);assert.match(root.textContent,/실제 계약 원표 아님/);assert.match(root.textContent,/실제 계약일 미확인/);assert.match(root.textContent,/USD/);assert.match(root.textContent,/KRW/);assert.equal(descendants(root).filter(n=>n.tag==='svg').length,0);}
 finally{globalThis.document=old;}
});
