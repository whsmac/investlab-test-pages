import test from 'node:test';import assert from 'node:assert/strict';
import {GPU_PUBLIC_RECEIPT,GPU_PUBLIC_SOURCES,parseGpuPublicReports,gpuPublicWindow,createGpuPublicReader} from '../src/market/phase15-gpu-public-reports.mjs';
import {renderGpuPublicReports} from '../src/ui/phase15-gpu-public-reports-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const dates=['2023-10-25','2024-09-17','2024-10-03','2025-12-30','2026-06-24','2026-09-02'];
const sample=()=>({format:'INVESTLAB_H100_PCIE_PUBLIC_REPORTS_V1',retrievedOn:GPU_PUBLIC_RECEIPT.retrievedOn,recordedAt:GPU_PUBLIC_RECEIPT.recordedAt,sku:'NVIDIA H100 PCIe 80GB',unit:'USD',retail:{source:'Glass It',url:GPU_PUBLIC_SOURCES.retail,retailerProductUrl:GPU_PUBLIC_SOURCES.product,retailer:'Newegg',region:'US',condition:'new (listing title)',classification:'reported-retail-posted-price',publicationDate:null,activeMonitoring:false,providerRecordCount:474,rawRowCount:0,first:dates[0],last:dates.at(-1),points:dates.map((date,i)=>({date,value:20000+i*100})),reportedLowDate:'2026-07-13',reportedLow:20000,displayHeader:{date:'2026-12-28',value:21000,classification:'display-only-inactive-monitoring'}},executed:{source:'CCIR',url:GPU_PUBLIC_SOURCES.executed,asOf:'2026-12-27',recordSalesThrough:'2026-12-11',recordSalesThroughScope:'all covered models',classification:'provider-reported-used-sales-median-and-asks-separate',executedMedianUsd:19000,executedSample:8,postedAskMedianUsd:22000,postedAskSample:10,postedAskSources:3,threeYearUnits:55,recentWindowDays:null,individualSalesPublished:false}});
test('B169 reported price points separate from inactive header and provider medians, no return or line',()=>{
 const d=parseGpuPublicReports(JSON.stringify(sample())),v=gpuPublicWindow(d.retail,'3y');assert.equal(v.points.length,6);assert.equal(v.end,'2026-09-02');assert.equal(v.change,null);assert.equal(gpuPublicWindow(d.retail,'1d').points.length,0);assert.equal(d.retail.rawRowCount,0);assert.equal(d.executed.recentWindowDays,null);
});
test('B169 wrong SKU, changed source, synthetic raw rows or unsupported recent window rejected',()=>{
 for(const tweak of [j=>j.sku='H100 SXM',j=>j.retail.points.reverse(),j=>j.retail.url='https://example.com',j=>j.retail.rawRowCount=474,j=>j.retail.activeMonitoring=true,j=>j.executed.recentWindowDays=90,j=>j.executed.individualSalesPublished=true]){
  const j=sample();tweak(j);assert.throws(()=>parseGpuPublicReports(JSON.stringify(j)));
 }
});
test('B169 exact receipt refuses altered bytes, cancels late response',async()=>{
 const r=createGpuPublicReader();await r.open(new Blob([new Uint8Array(GPU_PUBLIC_RECEIPT.bytes)]));assert.equal(r.view().status,'error');r.clear();let done;const run=r.open({size:GPU_PUBLIC_RECEIPT.bytes,arrayBuffer:()=>new Promise(res=>done=res)});r.clear();done(new ArrayBuffer(GPU_PUBLIC_RECEIPT.bytes));await run;assert.equal(r.view().status,'idle');assert.equal(r.view().data,null);
});
test('B169 separate six-point chart and median summary, no inactive header point or current price',()=>{
 const prev=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const d=parseGpuPublicReports(JSON.stringify(sample())),root=renderGpuPublicReports({view:()=>({status:'ready',data:d,readAt:'2026-12-29T00:00:00Z',message:'참고'})},'3y');assert.match(root.textContent,/모니터링 중단 → 신규 관측\/현재가격 아님/);assert.match(root.textContent,/거래 중앙값 19,000 USD/);assert.match(root.textContent,/게시 호가 중앙값 22,000 USD/);assert.equal(descendants(root).filter(x=>x.tag==='svg').length,1);assert.equal(descendants(root).filter(x=>x.tag==='polyline').length,0);}finally{globalThis.document=prev;}
});
test('B176 CCIR same-edition 180-day window metadata, no copied monthly series',async()=>{
 const {CCIR_B176:c,ccirRecentWindow}=await import('../src/market/phase15-gpu-public-reports.mjs');
 const d=parseGpuPublicReports(JSON.stringify(sample()));assert.equal(ccirRecentWindow(d.executed),180);assert.equal(d.executed.recentWindowDays,null);
 assert.equal(ccirRecentWindow({...d.executed,asOf:'2026-12-28'}),null);assert.equal(ccirRecentWindow({...d.executed,executedSample:9}),null);
 assert.equal(c.saleMonths+c.noSaleTrailingMonths+c.absentMonths,c.spanMonths);assert.equal(c.monthlySaleCount,15);assert.equal(c.seriesStored,false);assert.equal(c.thirtyDayWithheld,true);
 const prev=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderGpuPublicReports({view:()=>({status:'ready',data:d,readAt:'2026-12-29T00:00:00Z',message:'참고'})},'3y');assert.match(root.textContent,/최근 180일 집계/);assert.match(root.textContent,/시계열 저장·복제하지 않고/);assert.equal(descendants(root).filter(x=>x.tag==='svg').length,1);}finally{globalThis.document=prev;}
});
