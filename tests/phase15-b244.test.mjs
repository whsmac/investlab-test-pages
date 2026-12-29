import test from 'node:test';
import assert from 'node:assert/strict';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
import {yahooBase} from '../src/market/phase15-yahoo-vix.mjs';
import {VIX_B185_SOURCE_AUDIT,VIX_B185_SOURCE_NOTE} from '../src/market/phase15-vix-policy.mjs';
const inventory={
 liquidity:'on_rrp srf sofr fed_assets fed_treasuries bank_reserves tga fed_target_range m2',
 rates:'us2y us10y usdkrw wti btc nasdaq100_futures',
 indices:'sp500 dow nasdaq nasdaq100 sox',
 risk:'hy_spread cdx_ig cdx_hy vix cnn_fear_greed fear_greed',
 flows:'margin_debt retail_buying algo_buying pension_buying institutional_buying btc_etf',
 valuation:'sp500_forward_pe nasdaq100_forward_pe sox_forward_pe sp500_growth_margin nasdaq100_growth_margin',
 inflation:'cpi_headline cpi_core ppi_headline ppi_core pce_headline pce_core',
 chips:'dram_price nand_price hbm_price gpu_price'
};
test('B244 Dec 25 tracker inventory exact ID parity, supplemental gold and separate screen sections',()=>{
 const tracker=INDICATORS.filter(x=>x.tracker);
 assert.equal(tracker.length,47);assert.equal(new Set(tracker.map(x=>x.id)).size,47);
 for(const [group,ids] of Object.entries(inventory))assert.deepEqual(tracker.filter(x=>x.group===group).map(x=>x.id),ids.split(' '));
 assert.deepEqual(INDICATORS.filter(x=>!x.tracker).map(x=>x.id),['gold']);
 assert.deepEqual(SECTIONS.map(x=>x.id),'market_summary fed_briefing heatmap_spy heatmap_qqq heatmap_dia heatmap_soxx watchlist update_status contracts_table contracts_band inventory glossary'.split(' '));
 assert.equal(tracker.length+SECTIONS.length,59);
});
test('B244 historical Cboe/FRED audit scope does not contradict stored Yahoo 12/28 close',()=>{
 assert.equal(VIX_B185_SOURCE_AUDIT.commonThrough,'2026-12-24');
 assert.deepEqual(yahooBase.at(-1),['2026-12-28',15.43]);
 assert.match(VIX_B185_SOURCE_NOTE,/12\/28 Yahoo 공개 일별 종가는 별도 경로/);
 assert.doesNotMatch(VIX_B185_SOURCE_NOTE,/12\/28 종가 미입수/);
});
