import test from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_HISTORY_LINKS,nativeHistoryLinks} from '../src/market/phase15-native-history-links.mjs';
import {renderNativeHistoryLinks} from '../src/ui/phase15-native-history-ui.mjs';
import {CONTRACT_SOURCE_CONTEXT} from '../src/market/phase15-contract-source-candidates.mjs';
import {contractEditionView} from '../src/market/phase15-contract-editions.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
test('B121 source-native history navigation only: six exact indicators, no provider observations or VXN leakage',()=>{
 assert.deepEqual(Object.keys(NATIVE_HISTORY_LINKS).sort(),['btc_etf','dow','hy_spread','nasdaq','sox','vix']);
 const held={points:[],change:null},compared={points:[{},{}],change:{value:1}};
 const all=Object.values(NATIVE_HISTORY_LINKS).flat();
 assert.equal(all.length,8);
 assert.ok(all.every(r=>r.checkedOn==='2026-12-28'&&Object.isFrozen(r)&&new URL(r.url).protocol==='https:'&&!Object.hasOwn(r,'value')&&!Object.hasOwn(r,'collectedAt')));
 for(const id of Object.keys(NATIVE_HISTORY_LINKS)){assert.ok(nativeHistoryLinks(id,held).length);assert.equal(nativeHistoryLinks(id,compared).length,0)}
 for(const id of ['vxn','sp500','__proto__','toString','cnn_fear_greed'])assert.equal(nativeHistoryLinks(id,held).length,0);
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
