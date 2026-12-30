// Reused from 1.5 d628315e src/ui/phase15-tracker-layout.mjs chipPriceViews.
// Only public references missing from the existing 2.5 display are included.
import {HBM_INDEX} from '../market/phase15-hbm-freshness.mjs';
// Publicly reported individual facts, not a licensed daily history. Preserve the
// owner-confirmed SKUs; the previously collected BOK index is never a price point.
const DRAM_HISTORY='https://tradebigdata.com/prices/dram-ddr5-16gb';
const DRAM_CHECK='https://www.ebee.com/blog/ddr5-spot-prices-below-50-dram-contract-talks-dec-24-2026/';
const NAND_REPORTS=[
 ['2026-11-16',13.786,'https://www.trendforce.com/news/2026/11/25/insights-memory-spot-price-update-ddr4-ddr3-bear-the-brunt-of-weak-consumer-demand-mainstream-ddr4-down-1-61'],
 ['2026-11-30',12.659,'https://www.trendforce.com/news/2026/12/02/insights-memory-spot-price-update-512gb-tlc-wafer-spot-prices-fall-8-18-on-weak-nand-demand-outlook-for-the-coming-quarter/'],
 ['2026-12-07',10.069,'https://www.trendforce.com/news/2026/12/09/insights-memory-spot-price-update-512gb-tlc-nand-wafer-spot-prices-tumble-20-46-amid-inventory-sell-offs/'],
 ['2026-12-14',9.375,'https://www.trendforce.com/news/2026/12/16/insights-memory-spot-price-update-ddr5-prices-fall-5-28-nand-price-declines-expected-to-moderate/']
];
const GPU_REPORT='https://aliteq.com/h100-price';

const p=(date,value,url)=>({date,value,url});
const dram=[p('2026-10-30',61.5,DRAM_HISTORY),p('2026-12-01',59.433,DRAM_HISTORY),p('2026-12-16',52.5,DRAM_CHECK),p('2026-12-21',50.833,DRAM_HISTORY),p('2026-12-22',50.167,DRAM_CHECK),p('2026-12-23',49.5,DRAM_CHECK),p('2026-12-24',49.167,DRAM_HISTORY),p('2026-12-28',49.167,DRAM_HISTORY)];
const hbm=[p('2025-08-10',300,HBM_INDEX),p('2025-11-05',370,HBM_INDEX),p('2026-10-02',432,HBM_INDEX)];
const format=rows=>rows.map(r=>r.date+' '+r.value).join(' / ');
export const chipReferences={
 dram_price:[
  {source:'TrendForce / DRAMeXchange',url:'https://www.trendforce.com/price/dram/dram_contract',date:'2026-12-30',
   detail:'2026-12-30 11:00 GMT+8 · DDR5 16Gb 4800/5600 현물 평균 49.141 USD/칩 보고 · 12/29 18:10과 별도 세션 · 체결가 미확인'},
  ...[DRAM_CHECK,DRAM_HISTORY].map(url=>({
   source:url===DRAM_CHECK?'eBee':'TradeBigData',url,
   date:dram.filter(r=>r.url===url).at(-1).date,detail:'DDR5 16Gb 4800/5600 현물 평균 보고 (USD/칩) · '+format(dram.filter(r=>r.url===url))+' · 관측일 기준 · 최초 게시시각 미확인'
  }))
 ],
 nand_price:NAND_REPORTS.map(([date,value,url])=>({
  date,source:'TrendForce · 주간 현물 호가',url,
  detail:date+' 기준 · 512Gb TLC 웨이퍼 현물 평균 '+value+' USD/wafer 보고 · 주간 표본 · 체결가 미확인'
 })),
 hbm_price:[{source:'VLSI Korea Market · 언론 보도',url:HBM_INDEX,date:hbm.at(-1).date,
  detail:'HBM3E 36GB 12-Hi 장기 계약가 추정 (USD/스택) · 보도일 기준 · '+format(hbm)+
   ' · 계약일·상대방·조건 미확인 · 10/2 범위와 별도 보도 추정치로 중복 집계 제외'}],
 gpu_price:[{source:'Aliteq · eBay 매물 3건 평균',url:GPU_REPORT,date:'2026-12-29',
  detail:'2026-12-22 참고 · H100 PCIe 80GB 호가 추정 39,247 USD/카드 · 12/29 보도에서 인용한 1주 전 값 · 12/25 호가의 12/30 재보도는 신규 관측 제외'}]
};
