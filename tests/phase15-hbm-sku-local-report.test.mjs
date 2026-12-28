import test from 'node:test';import assert from 'node:assert/strict';
import {HBM_SKU_RECEIPT as r,HBM_SKU_PAGE,HBM_SKU,parseHbmSkuAudit,createHbmSkuReader} from '../src/market/phase15-hbm-sku-local-report.mjs';
import {renderHbmSkuAudit} from '../src/ui/phase15-hbm-sku-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
import {LOCAL_FILE_PLAN} from '../src/market/phase15-local-file-plan.mjs';
import {LOCAL_BATCH_GROUPS} from '../src/market/phase15-local-file-batch.mjs';
// Synthetic display price only. Actual receipt is independently checked in scratch.
const dates=['2026-12-26','2026-12-28'],sha='a'.repeat(64);
const fixture=()=>({format:'INVESTLAB_HBM_SKU_DISPLAY_AUDIT_V1',retrievedOn:r.retrievedOn,recordedAt:r.recordedAt,source:'SEMIXClub',classification:'public-displayed-spot-reference-not-confirmed-trade',sku:HBM_SKU,product:'Samsung HBM3E',currency:'USD',unit:null,actualQuoteDate:null,productPage:HBM_SKU_PAGE,productPageSha256:sha,displayedRows:dates.map(displayDate=>({displayDate,displayedPrice:1})),dailyStatus:dates.map((reportDate,i)=>({reportDate,reportScope:'HBM3E Chip (SKU unspecified)',newPriceRecorded:false,lastReportedNewPriceDate:'2026-09-01',daysWithoutNewPrice:[116,118][i],actualQuoteDate:null,url:'https://semixclub.com/report/'+reportDate,pageSha256:sha}))});
test('B163 rejects promotion of displayed price to actual trade, changed product/units, dates or broad report freshness',()=>{
 assert.equal(parseHbmSkuAudit(JSON.stringify(fixture())).displayedRows.length,2);
 for(const change of [j=>j.actualQuoteDate=dates[0],j=>j.unit='stack',j=>j.sku='other',j=>j.currency='KRW',j=>j.displayedRows[1].displayedPrice=2,j=>j.dailyStatus[0].newPriceRecorded=true,j=>j.dailyStatus[1].daysWithoutNewPrice=0,j=>j.dailyStatus[0].reportScope=HBM_SKU,j=>j.dailyStatus[0].url=HBM_SKU_PAGE]){
  const j=fixture();change(j);assert.throws(()=>parseHbmSkuAudit(JSON.stringify(j)));
 }
});
test('B163 only fixed private receipt; clear cancels pending read; existing manifest routes one file once',async()=>{
 const rd=createHbmSkuReader(),b=new Uint8Array(r.bytes);await rd.open({size:b.length,arrayBuffer:async()=>b.buffer});assert.equal(rd.view().status,'error');assert.equal(rd.summary(),null);
 let finish;const run=rd.open({size:b.length,arrayBuffer:()=>new Promise(res=>finish=res)});rd.clear();finish(b.buffer);await run;assert.equal(rd.view().status,'idle');
 const [name]=LOCAL_BATCH_GROUPS.hbm_sku;const f=LOCAL_FILE_PLAN.find(x=>x.name===name);assert.deepEqual(f.ids,['hbm_price']);assert.equal(f.sha,r.sha);assert.equal(f.bytes,r.bytes);
});
test('B163 two displayed entries and broad freshness checks have separate labels, no graph or contract acceptance',()=>{
 const data=parseHbmSkuAudit(JSON.stringify(fixture())),reader={view:()=>({status:'ready',data,readAt:'test',message:'synthetic'})},old=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderHbmSkuAudit(reader);assert.match(root.textContent,/실제 관측일 미확인/);assert.match(root.textContent,/SKU 미기재/);assert.match(root.textContent,/신규 가격 미확인 118일/);assert.match(root.textContent,/정식 계약 원표·일별 장기 그래프·현재값 및 공식 갱신 상태와 합산하지 않음/);assert.equal(descendants(root).filter(n=>n.tag==='svg').length,0);}
 finally{globalThis.document=old;}
});
