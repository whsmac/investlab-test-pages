import test from 'node:test';
import assert from 'node:assert/strict';
import {AP_CLOSE_BASIS,AP_CLOSE_RECEIPT,AP_CLOSE_SPECS,parseApClose,createApCloseReader,apCloseComparisonRows} from '../src/market/phase15-ap-close-local-report.mjs';
import {compareLocalReportEditions} from '../src/market/phase15-local-report-compare.mjs';
import {renderApCloseReport} from '../src/ui/phase15-ap-close-local-report-ui.mjs';
import {Node} from './helpers/phase15-dom-fixture.mjs';
const file=()=>({...AP_CLOSE_BASIS,recordedAt:AP_CLOSE_RECEIPT.recordedAt,retrievedOn:AP_CLOSE_RECEIPT.retrievedOn,rows:[{id:'dow',close:100.25},{id:'nasdaq',close:200.75}]});
test('B190 exact post-session report has two distinct index ids; no official EOD promotion, no invalid coordinates',()=>{
 const j=file();assert.deepEqual(parseApClose(JSON.stringify(j)),j.rows);
 for(const mutate of [v=>v.officialEodVerified=true,v=>v.observedOn='2026-12-29',v=>v.rows[0].id='sp500',v=>v.rows[1].close=0,v=>v.rows[1].close=200.751,v=>v.sourceUrl='https://example.test',v=>v.rows.reverse()]){
  const v=file();mutate(v);assert.throws(()=>parseApClose(JSON.stringify(v)));
 }
});
test('B190 exact report comparison is separate from official history, rejects different source or date and emits no private values',()=>{
 const s={status:'ready',rows:file().rows},one={...AP_CLOSE_SPECS[0],values:[100.25]},two={...AP_CLOSE_SPECS[1],values:[201]};
 const r=compareLocalReportEditions([one,two],{apClose:s});
 assert.equal(r.sourceRows,2);assert.equal(r.eligibleRows,2);assert.equal(r.groups[0].counts.same,1);assert.equal(r.groups[0].counts.different,1);assert.equal(r.formalAccepted,0);
 assert.doesNotMatch(JSON.stringify(r),/100\.25|201/);
 for(const bad of [{...one,source:'Nasdaq GIW'},{...one,asOf:'2026-12-24'},{...one,url:'https://example.test'}]){
  const g=compareLocalReportEditions([bad],{apClose:s}).groups[0];assert.equal(g.counts.same,0);assert.equal(g.counts.basisGap,1);
 }
 assert.equal(apCloseComparisonRows({status:'idle',rows:s.rows}),null);
});
test('B190 private file reader rejects tampering and cancellation; UI shows observed, published and read dates separately',async()=>{
 const r=createApCloseReader({now:()=>new Date('2026-12-28T22:01:00Z')});
 await r.open(new Blob([new Uint8Array(AP_CLOSE_RECEIPT.bytes)]));assert.equal(r.view().status,'error');
 let done;const p=r.open({size:AP_CLOSE_RECEIPT.bytes,arrayBuffer:()=>new Promise(res=>done=res)});r.clear();done(new ArrayBuffer(AP_CLOSE_RECEIPT.bytes));await p;assert.equal(r.view().status,'idle');
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const ui=renderApCloseReport('dow',{view:()=>({status:'ready',rows:file().rows,readAt:'2026-12-28T22:01:00Z',message:'합성 시험'})});
  assert.match(ui.textContent,/100\.25/);assert.doesNotMatch(ui.textContent,/200\.75/);assert.match(ui.textContent,/거래 기준일 2026-12-28/);assert.match(ui.textContent,/공식 원표·과거 그래프·현재값/);
 }finally{globalThis.document=old;}
});
