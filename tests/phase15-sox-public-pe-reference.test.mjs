import test from 'node:test';import assert from 'node:assert/strict';
import {SOX_PE_REPORT_RECEIPT,SOX_PE_REPORT_SOURCES,NQ_LATEST_PUBLIC_AUDIT,parseSoxPublicPeReference,createSoxPublicPeReader} from '../src/market/phase15-sox-public-pe-reference.mjs';
import {renderSoxPublicPeReference} from '../src/ui/phase15-sox-public-pe-reference-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const coords=[
 ['corgi','2025-04','month','point',null],['corgi','2026-06-22','day','point',null],
 ['corgi','2026-11','month','point',null],['corgi','2026-12-07','day','point',null],
 ['marketwatch','2022-10-14','day','point',null],['marketwatch','2025-YE','year-end','point',null],
 ['marketwatch','2026-11-05','day','point',null],['alger','2026-11-05','day','point',null],
 ['alger','2026-11-05','day','period-average','2016-11-30']
];
const fixture=()=>({format:'INVESTLAB_SOX_PUBLIC_PE_REPORT_V1',batch:'B157',retrievedOn:SOX_PE_REPORT_RECEIPT.retrievedOn,recordedAt:SOX_PE_REPORT_RECEIPT.recordedAt,
 rows:coords.map(([edition,period,precision,kind,start],i)=>({edition,...SOX_PE_REPORT_SOURCES[edition],period,precision,kind,start,value:10+i,unit:'x',classification:'reported-consensus-forward-pe',note:'test only'}))});
test('B157 separates report dates, precision, same-date publishers and average; rejects changed coordinates',()=>{
 const j=fixture(),rows=parseSoxPublicPeReference(JSON.stringify(j));
 assert.equal(rows.length,9);assert.equal(rows.filter(r=>r.precision==='day'&&r.kind==='point').length,5);
 assert.equal(rows.filter(r=>r.kind==='point'&&r.period==='2026-11-05').length,2);
 for(const mutation of [j=>j.rows[0].period='2025-04-30',j=>j.rows[8].kind='point',j=>j.rows[7].provider='Bloomberg',j=>j.rows[4].access='direct-public-html',j=>j.rows[3].value=null,j=>j.rows[7].edition='marketwatch']){
  const copy=fixture();mutation(copy);assert.throws(()=>parseSoxPublicPeReference(JSON.stringify(copy)));
 }
 const a=NQ_LATEST_PUBLIC_AUDIT;assert.equal(a.nqRows,1);assert.equal(a.newUniqueDates,0);assert.equal(a.sameDateAndCloseB151,true);assert.equal(a.sameDateAndCloseB156,true);assert.equal(a.officialSettlementVerified,false);assert.equal(a.dataPersisted,false);
});
test('B157 UI uses separate exact-day scatter plots, source discrepancy, archive average and no invented dates or combined line',()=>{
 const original=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const rows=parseSoxPublicPeReference(JSON.stringify(fixture())),root=renderSoxPublicPeReference({view:()=>({status:'ready',rows,readAt:'test',message:'test'})});
  const all=descendants(root);assert.equal(all.filter(n=>n.tag==='svg').length,2);assert.equal(all.filter(n=>n.tag==='circle').length,4);
  assert.equal(all.filter(n=>n.tag==='tr').length,12);assert.equal(all.filter(n=>n.tag==='polyline').length,0);
  assert.match(root.textContent,/불일치/);assert.match(root.textContent,/정확 관측일 미확인/);assert.match(root.textContent,/기간평균/);assert.match(root.textContent,/보도 발췌/);
  assert.ok(!root.textContent.includes('2025-04-30'));
 }finally{globalThis.document=original}
});
test('B157 reader rejects wrong hash and clear cancels late asynchronous file',async()=>{
 const reader=createSoxPublicPeReader();await reader.open({size:SOX_PE_REPORT_RECEIPT.bytes,arrayBuffer:async()=>new ArrayBuffer(SOX_PE_REPORT_RECEIPT.bytes)});
 assert.equal(reader.view().status,'error');assert.equal(reader.view().rows.length,0);assert.equal(reader.summary(),null);
 let finish;const reading=reader.open({size:SOX_PE_REPORT_RECEIPT.bytes,arrayBuffer:()=>new Promise(resolve=>{finish=resolve;})});
 reader.clear();finish(new ArrayBuffer(SOX_PE_REPORT_RECEIPT.bytes));await reading;assert.equal(reader.view().status,'idle');assert.equal(reader.view().rows.length,0);
});
