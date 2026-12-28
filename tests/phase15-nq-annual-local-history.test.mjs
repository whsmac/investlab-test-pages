import test from 'node:test';import assert from 'node:assert/strict';
import {NQ_ANNUAL_RECEIPT as r,NQ_ANNUAL_URL,parseNqAnnualHistory,createNqAnnualReader} from '../src/market/phase15-nq-annual-local-history.mjs';
import {renderNqAnnualHistory} from '../src/ui/phase15-nq-annual-local-history-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic values and counts with same schema; no downloaded summary values.
const fixture=()=>({format:'INVESTLAB_MARKETPARQUET_NQ_ANNUAL_V1',source:NQ_ANNUAL_URL,publisher:'MarketParquet',symbol:'NQ',basis:'continuous-ratio-adjusted-settlement-close',scope:'yearly-last-close-aggregate',unit:'index points',archiveFirst:r.sourceFirst,archiveLast:r.sourceLast,archiveDailyBarsAdvertised:r.advertisedDailyBars,retrievedAt:r.retrievedAt,rows:Array.from({length:19},(_,i)=>({year:2008+i,reportedTradingDays:i===18?251:252,lastClose:100+i,asOf:i===18?r.sourceLast:null,status:i===18?'partial-year':'yearly-reported'}))});
test('B156 requires ratio-adjusted annual data, exact row count, no invented dates or complete 2026 year',()=>{
 const rows=parseNqAnnualHistory(JSON.stringify(fixture()));assert.equal(rows.length,19);assert.equal(rows.at(-1).status,'partial-year');
 for(const change of [j=>j.basis='unadjusted',j=>j.scope='daily',j=>j.rows[0].asOf='2008-12-31',j=>j.rows[18].status='yearly-reported',j=>j.rows[0].reportedTradingDays++,j=>j.rows[1].year=2008]){
  const j=fixture();change(j);assert.throws(()=>parseNqAnnualHistory(JSON.stringify(j)));
 }
});
test('B156 exact personal file only and annual chart marks last partial year, not 4787 bars or daily periods',async()=>{
 const rd=createNqAnnualReader(),b=new Uint8Array(r.bytes);await rd.open({size:b.length,arrayBuffer:async()=>b.buffer});assert.equal(rd.view().status,'error');assert.equal(rd.summary(),null);rd.clear();
 const rows=parseNqAnnualHistory(JSON.stringify(fixture())),reader={view:()=>({status:'ready',rows,readAt:'test',message:'synthetic'})},old=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderNqAnnualHistory(reader),nodes=descendants(root);
  assert.match(root.textContent,/일별 0행/);assert.match(root.textContent,/2026\* 부분연도/);assert.match(root.textContent,/일별 1일~3년 등락 미산출/);assert.equal(nodes.filter(n=>n.tag==='svg').length,1);assert.equal(nodes.filter(n=>n.tag==='tr').length,20);assert.ok(nodes.some(n=>n.tag==='line'&&n.attrs['stroke-dasharray']==='4 3'));
 }finally{globalThis.document=old;}
});
