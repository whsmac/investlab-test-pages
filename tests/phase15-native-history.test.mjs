import test from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_HISTORY_LINKS,nativeHistoryLinks} from '../src/market/phase15-native-history-links.mjs';
import {renderNativeHistoryLinks} from '../src/ui/phase15-native-history-ui.mjs';
import {CONTRACT_SOURCE_CONTEXT} from '../src/market/phase15-contract-source-candidates.mjs';
import {contractEditionView} from '../src/market/phase15-contract-editions.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
test('B121 source-native history navigation only: six exact indicators, no provider observations or VXN leakage',()=>{
 assert.deepEqual(Object.keys(NATIVE_HISTORY_LINKS).sort(),['btc_etf','cnn_fear_greed','dow','gpu_price','hy_spread','nasdaq','nasdaq100_futures','nasdaq100_growth_margin','sox','sox_forward_pe','sp500_forward_pe','sp500_growth_margin','vix']);
 const held={points:[],change:null},compared={points:[{},{}],change:{value:1}};
 const all=Object.values(NATIVE_HISTORY_LINKS).flat();
 assert.equal(all.length,23);
 assert.ok(NATIVE_HISTORY_LINKS.sox_forward_pe.some(r=>r.url.includes("bankinvest.dk/media/")&&r.detail.includes("외부 조회만")));
 assert.ok(NATIVE_HISTORY_LINKS.nasdaq.some(r=>r.url.includes("DailyMarketFiles")&&r.detail.includes("245거래일 실제 확인")));
 assert.ok(all.every(r=>(r.checkedOn===((r.url.includes('bankinvest.dk/media/')||r.url.includes('filings.report')||r.url.includes('marketparquet.com')||r.url.includes('indexes.nasdaqomx.com/Index/History/')||r.url.includes('spglobal.com/spdji/en/indices/equity/dow-jones-industrial-average/'))?'2026-12-29':'2026-12-28'))&&Object.isFrozen(r)&&new URL(r.url).protocol==='https:'&&!Object.hasOwn(r,'value')&&!Object.hasOwn(r,'collectedAt')));
 for(const id of Object.keys(NATIVE_HISTORY_LINKS)){assert.ok(nativeHistoryLinks(id,held).length);assert.equal(nativeHistoryLinks(id,compared).length,0)}
 for(const id of ['vxn','sp500','__proto__','toString'])assert.equal(nativeHistoryLinks(id,held).length,0);
 const original=globalThis.document;
 try{globalThis.document={createElement:t=>new Node(t)};
  const root=renderNativeHistoryLinks('vix',held),links=descendants(root).filter(n=>n.tag==='a');
  assert.match(root.textContent,/내부 그래프\/수집 미연결/);
  assert.equal(links.length,2);assert.ok(links.every(a=>a.target==='_blank'&&a.rel==='noopener noreferrer'));
  assert.ok(!descendants(root).some(n=>['iframe','img','script'].includes(n.tag)));
  assert.equal(renderNativeHistoryLinks('vxn',held),null);assert.equal(renderNativeHistoryLinks('vix',compared),null);
 }finally{globalThis.document=original}
});
test('B121 contract context is not a range or estimated price; source and definition distinguish actual summary, methodology, company results',()=>{
 assert.deepEqual(CONTRACT_SOURCE_CONTEXT.map(x=>x.kind),['methodology','actual-summary','issuer-results']);
 assert.ok(CONTRACT_SOURCE_CONTEXT.every(x=>new URL(x.url).protocol==='https:'&&!Object.hasOwn(x,'lower')&&!Object.hasOwn(x,'upper')&&!Object.hasOwn(x,'value')));
 assert.equal(contractEditionView([]).table.flatMap(r=>r.cells).filter(c=>c.lower!==null).length,0);
});

test('B127 missing contract cells have individual exact source context, not synthetic price ranges or forecasts classified as realised',async()=>{
 const {CONTRACT_CELL_SOURCES,contractCellSource}=await import('../src/market/phase15-contract-source-candidates.mjs');
 const {renderContractTable,renderContractBand}=await import('../src/ui/phase15-contracts-ui.mjs');
 const rows=contractEditionView([]).table,cells=rows.flatMap(r=>r.cells),mapped=cells.map(contractCellSource).filter(Boolean);
 assert.equal(cells.length,12);assert.equal(mapped.length,11);
 assert.equal(mapped.filter(x=>x.kind==='forecast-range').length,7);
 assert.equal(mapped.filter(x=>x.kind==='actual-summary-range').length,1);
 const q2=cells.find(c=>c.series==='dram'&&c.quarter==='2026-Q2');
 const q3=cells.find(c=>c.series==='dram'&&c.quarter==='2026-Q3');
 assert.equal(contractCellSource(q2).dateKind,'보고서 수정일');
 assert.equal(contractCellSource(q3).kind,'forecast-range');
 assert.equal(contractCellSource({...q2,label:'일반 DRAM'}),null);
 assert.equal(contractCellSource({...q2,lower:10,upper:20}),null);
 assert.equal(contractCellSource(cells.find(c=>c.series==='dram'&&c.quarter==='2027-Q2')),null);
 assert.ok(Object.values(CONTRACT_CELL_SOURCES).every(r=>!Object.hasOwn(r,'lower')&&!Object.hasOwn(r,'upper')&&!Object.hasOwn(r,'value')&&new URL(r.url).hostname==='www.trendforce.com'));
 assert.equal(cells.filter(c=>c.lower!==null||c.upper!==null).length,0);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const table=new Node('div'),band=new Node('div');
  renderContractTable(table,rows);renderContractBand(band,rows);
  const links=descendants(table).filter(n=>n.tag==='a');
  assert.equal(links.filter(a=>a.textContent.includes('원천 참고')).length,11);assert.equal(links.filter(a=>a.textContent.includes('사후 보고')).length,1);assert.ok(links.every(a=>a.target==='_blank'&&a.rel==='noopener noreferrer'));
  assert.ok(!descendants(band).some(n=>['polyline','polygon','circle'].includes(n.tag)));
 }finally{globalThis.document=old}
});
