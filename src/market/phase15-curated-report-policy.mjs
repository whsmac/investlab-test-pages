// Named single factual observations only; not an automated article scraper, market series, or data feed.
export const CURATED_REPORTS=Object.freeze({
 hbm_price:Object.freeze({series:'LUMINIX_HBM3E_36GB_12HI_REPORTED_CONVERSION',provider:'Luminix / 매일경제',url:'https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1',original:'https://m.mk.co.kr/news/business/12167164',rights:'https://www.useluminix.com/terms',observation:'2026-10-02',published:'2026-12-18',unit:'USD/36GB 12-Hi stack',notice:'보도 기반 환산 추정 · HBM3E 36GB 스택, 원 언론 보도일 기준 · 실제 거래/계약가격 아님 · 보도보고서 발행 2026-12-18 · 대량 수집 금지'}),
 gpu_price:Object.freeze({series:'ALITEQ_H100_PCIE_80GB_EBAY_ASK_SAMPLE',provider:'Aliteq / GPU Poet',url:'https://aliteq.com/h100-price?v=dec27',original:'https://aliteq.com/h100-price?v=dec27',rights:'https://aliteq.com/editorial-policy',observation:'2026-12-25',published:'2026-12-27',unit:'USD/H100 PCIe 80GB card',notice:'eBay 매물 3건 평균 호가 추정 · 실제 체결가 아님 · 표본 관측일 2026-12-25 / 보도일 2026-12-27 · 자동 크롤링 권리 미확인'})
});
export const CURATED_APPROVAL='HANSUK_PHASE15_REPORT_FACT_20261227';
export const curatedReport=id=>Object.hasOwn(CURATED_REPORTS,id)?CURATED_REPORTS[id]:null;
export function validCuratedRow(id,r){const s=curatedReport(id);return !!s&&Array.isArray(r)&&r.length===2&&r[0]===s.observation&&typeof r[1]==='string'&&/^\d+(\.\d+)?$/.test(r[1])&&Number.isFinite(+r[1])&&+r[1]>0;}
