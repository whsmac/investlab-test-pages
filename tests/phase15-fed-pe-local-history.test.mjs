import test from 'node:test';import assert from 'node:assert/strict';
import {parseFedPeReport,createFedPeLocalReader} from '../src/market/phase15-fed-pe-local-history.mjs';
import {renderFedPeLocalHistory} from '../src/ui/phase15-fed-pe-local-history-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const now=()=>new Date('2026-12-28T14:29:00Z'),day='2026-12-28';
const html='<div class="figure-accessible-version" id="xfig1-4"><h5>Figure 1.4. S&amp;P 500 price-to-earnings ratio</h5><span class="tableunit">Ratio</span><table><thead><tr><th>Date</th><th>Forward Price-to-Earnings Ratio</th></tr></thead><tbody><tr><th>2026-08-01</th><td>10</td></tr><tr><th>2026-09-01</th><td>12</td></tr><tr><th>2026-10-01</th><td>14</td></tr></tbody></table><p>expected earnings for 12 months ahead, last month of the series, which is reported as of the data close date. The median value is 12 ratio.</p><p>Source: LSEG, Institutional Brokers</p></div><div class="figure-accessible-version" id="xfig1-5">';
const file=t=>{const bytes=new TextEncoder().encode(t);return {size:bytes.length,arrayBuffer:async()=>bytes.buffer};};
test('Fed FSR strict figure and monthly source coordinates, NTM estimated values, no arbitrary as-of or missing month',()=>{
 const d=parseFedPeReport(html,day);assert.deepEqual(d.rows.map(r=>r.value),[10,12,14]);assert.ok(d.rows.every(r=>r.estimated));assert.equal(d.declaredMedian,12);
 for(const v of [html.replace('Figure 1.4.','Figure 1.5.'),html.replace('Forward Price-to-Earnings Ratio','Trailing P/E'),html.replace('2026-09-01','2026-09-02'),html.replace('2026-09-01','2026-11-01'),html.replace('median value is 12','median value is 13'),html.replace('<td>12</td>','<td><script>12</script></td>'),html.replace('<td>12</td>','<td>-1</td>')])assert.throws(()=>parseFedPeReport(v,day));
});
test('report chart monthly periods only, unknown source file never claims data-close date, clear releases',async()=>{
 const r=createFedPeLocalReader({now});await r.open(file(html));assert.equal(r.view('1m').status,'ready');assert.equal(r.view('1m').view.change.value,2);assert.equal(r.view('1m').summary.dataClose,null);assert.equal(r.view('1d').view.change,null);assert.equal(r.view('1w').view.change,null);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{let ui=renderFedPeLocalHistory(r,'1m');assert.match(ui.textContent,/마지막 관측일 미확인/);assert.match(ui.textContent,/2026-09 → 2026-10/);assert.ok(descendants(ui).some(n=>n.tag==='svg'));r.clear();ui=renderFedPeLocalHistory(r,'1m');assert.ok(!descendants(ui).some(n=>n.tag==='svg'));}
 finally{globalThis.document=old;}
 let resolve;const pending=r.open({size:10,arrayBuffer:()=>new Promise(x=>resolve=x)});r.clear();resolve(new ArrayBuffer(10));await pending;assert.equal(r.view('1m').status,'idle');
});
