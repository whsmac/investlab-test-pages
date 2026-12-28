import test from 'node:test';import assert from 'node:assert/strict';
import {parseGpuDojoHtml,parseGpuOfferFacts,gpuOfferWindow,createGpuOfferLocalReader,GPU_OFFER_URL} from '../src/market/phase15-gpu-offer-local-history.mjs';
import {renderGpuOfferLocalHistory} from '../src/ui/phase15-gpu-offer-local-history-ui.mjs';import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const now=()=>new Date('2026-12-28T14:42:00Z'),day='2026-12-28',html='<h1>NVIDIA H100 PCIe - 80GB usable</h1> lowest offer we tracked from that retailer at weekly snapshots condition can vary between snapshots <p class="buy-updated">Prices last updated:<time dateTime="2026-12-28T03:46:20Z">x</time></p><table class="market-table"><caption>Lowest tracked offer per retailer · US · USD</caption><thead><tr><th>Date</th><th>eBay</th><th>Newegg</th></tr></thead><tbody><tr><td>Today, Dec 28, 2026</td><td>$2,000.00</td><td>–</td></tr><tr><td>Dec 21, 2026</td><td>–</td><td>$1,500.00</td></tr><tr><td>Dec 14, 2026</td><td>$1,000.00</td><td>$1,400.00</td></tr></tbody></table>';
const file=t=>{const b=new TextEncoder().encode(t);return {size:b.length,arrayBuffer:async()=>b.buffer};};
test('B149 GPU original table exact SKU, two retailer quotes, null missing, no mixing or period return',()=>{
 const d=parseGpuDojoHtml(html,day);assert.deepEqual(d.rows.map(r=>[r.date,r.ebay,r.newegg]),[['2026-12-14',1000,1400],['2026-12-21',null,1500],['2026-12-28',2000,null]]);
 for(const v of [html.replace('PCIe - 80GB','SXM - 80GB'),html.replace('US · USD','EU · EUR'),html.replace('Dec 21, 2026','Dec 28, 2026'),html.replace('$1,500.00','0'),html.replace('Today, Dec 28','Today, Dec 29')])assert.throws(()=>parseGpuDojoHtml(v,day));
 const a=gpuOfferWindow(d.rows,'ebay','1w',true),b=gpuOfferWindow(d.rows,'newegg','1m',true);
 assert.equal(a.points.length,1);assert.equal(a.change,null);assert.equal(a.missing,1);assert.equal(b.latest.date,'2026-12-21');assert.equal(b.stale,true);assert.equal(b.partial,true);
 assert.equal(gpuOfferWindow(d.rows,'ebay','1d',true).points.length,0);
 const j={format:'INVESTLAB_GPU_OFFER_FACTS_V1',source:GPU_OFFER_URL,sku:'NVIDIA H100 PCIe 80GB',region:'US',unit:'USD',measure:'lowest_tracked_retail_offer',...d};
 assert.equal(parseGpuOfferFacts(JSON.stringify(j),day).rows.length,3);j.rows[1].ebay=0;assert.throws(()=>parseGpuOfferFacts(JSON.stringify(j),day));
});
test('B149 reader uncertain file stays unverified, separate graphs and stale retailer label, clear cancels',async()=>{
 const r=createGpuOfferLocalReader({now});await r.open(file(html));assert.equal(r.view('1m').summary.verified,false);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const ui=renderGpuOfferLocalHistory(r,'1m');assert.match(ui.textContent,/최신 표 날짜 호가 없음/);assert.equal(descendants(ui).filter(n=>n.tag==='svg').length,2);r.clear();assert.ok(!descendants(renderGpuOfferLocalHistory(r,'1m')).some(n=>n.tag==='svg'));}
 finally{globalThis.document=old;}
 let resolve;const pending=r.open({size:1,arrayBuffer:()=>new Promise(x=>resolve=x)});r.clear();resolve(new ArrayBuffer(1));await pending;assert.equal(r.view('1m').status,'idle');
});
