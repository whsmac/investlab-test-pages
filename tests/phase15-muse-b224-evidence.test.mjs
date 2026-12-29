import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inventoryReferences,pcCorroboration,inventoryOpen,ndxReferences,ndxMarginStatus,MUSE_HANDOFF,cdxSettlement} from '../src/market/phase15-muse-b224-evidence.mjs';
import {inventoryReports,pcRelease} from '../src/market/phase15-mobile.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
test('B225 references have population, metric, date precision, source, kind; not observation payloads',()=>{
 assert.equal(new Set(inventoryReferences.map(x=>x.id)).size,8);
 for(const r of inventoryReferences){
  for(const k of ['population','metric','value','basis','publication','kind','source','url','note'])assert.ok(r[k]);
  assert.ok(r.url.startsWith('https://'));assert.equal(r.asOf,undefined);
 }
 assert.match(MUSE_HANDOFF,/독립 확인하지 않음/);
 assert.deepEqual(inventoryReports(inventoryReferences),[]);
 assert.deepEqual(quantitySeries(inventoryReferences),[]);
 assert.match(inventoryReferences.find(x=>x.id==='micron-accounting').note,/완제품/);
 assert.match(inventoryReferences.find(x=>x.id==='kb-finished').note,/수요 충족률/);
 assert.match(inventoryReferences.find(x=>x.id==='cloud-ai').note,/범위가 다름/);
});
test('Existing PC bars reused, new source is only corroboration; unknown quantities stay unknown',()=>{
 assert.deepEqual(pcRelease.rows.map(r=>[r.lo,r.hi]),[[6,9],[7,10]]);
 assert.match(pcCorroboration.note,/보강 출처만/);
 assert.ok(!inventoryReferences.some(x=>x.id==='pc-dram'));
 assert.match(inventoryOpen.join(' '),/리드타임으로 재고가 아님/);
 assert.match(inventoryOpen.join(' '),/확보 불가능이라고 판정하지 않음/);
});
test('NDX forecasts separated from unavailable CY2027 margin and no write or collection routes',()=>{
 assert.deepEqual(ndxReferences.map(x=>x.value),['40.5%','27%','약 35% · 약 13%']);
 assert.match(ndxReferences[2].basis,/단순 평균/);
 assert.match(ndxMarginStatus,/순이익률: 미확보/);
 const ui=readFileSync('src/ui/phase15-market-trends.mjs','utf8');
 const mobile=readFileSync('src/ui/phase15-mobile.mjs','utf8');
 assert.match(ui,/nasdaq100_growth_margin.*renderNdxPublicEvidence/);
 assert.match(mobile,/inventoryReferences.map/);
 assert.match(mobile,/pcCorroboration.url/);
 assert.doesNotMatch(readFileSync('src/ui/phase15-muse-b224-evidence-ui.mjs','utf8'),/fetch\(|localStorage|supabase/);
});
test('CDX settlement evidence is series/version specific raw price, never spread or acceptance',()=>{
 assert.equal(cdxSettlement.version,1);assert.equal(cdxSettlement.rawPrice,'1.059721');
 assert.match(cdxSettlement.unit,/미확인/);assert.equal(cdxSettlement.value,undefined);
 assert.match(readFileSync('src/ui/phase15-market-trends.mjs','utf8'),/cdx_hy.*renderCdxSettlementReference/);
});
