// Hansuk's 2026-12-30 real-use correction: ordering is a display projection only.
// 47 registry IDs retained; the additional graph slots do not create new indicators.
export const TRACKER_LAYOUT=Object.freeze([
 ['summary','기간별 시장 핵심 요약',[]],
 ['fed','기간별 연준 브리핑 · 정책 동향',['on_rrp','srf','sofr','fed_assets','fed_treasuries','bank_reserves','tga','fed_target_range']],
 ['indices','기간별 주요 지수',['sp500','dow','nasdaq','nasdaq100','sox','us2y','us10y','usdkrw','wti','btc','nasdaq100_futures','gold']],
 ['chip-prices','반도체 가격',['dram_price','nand_price','hbm_price','gpu_price']],
 ['contracts','서버 D램 · 기업용 SSD 계약가격과 재고 변화',[]],
 ['watch','관심종목 변화',[]],
 ['heatmaps','섹터 히트맵',[]],
 ['inflation','인플레이션 전년 대비',['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core']],
 ['sentiment','심리',['vix','cnn_fear_greed','fear_greed']],
 ['pe','선행 P/E · 10년 추이',['sp500_forward_pe','nasdaq100_forward_pe','sox_forward_pe']],
 ['earnings','성장률 · 순이익률',['sp500_growth_margin','nasdaq100_growth_margin']],
 ['credit','유동성 · 신용',['m2','hy_spread','cdx_ig','cdx_hy','margin_debt']],
 ['buying','매수 추세',['retail_buying','institutional_buying','pension_buying','algo_buying']]
].map(([key,title,ids])=>Object.freeze({key,title,ids:Object.freeze(ids)})));
export const BUYING_SUPPLEMENT_IDS=Object.freeze(['btc_etf']);
export const AUXILIARY_IDS=Object.freeze([]);
export const INFLATION_PAIRS=Object.freeze([['CPI','cpi_headline','cpi_core'],['PPI','ppi_headline','ppi_core'],['PCE','pce_headline','pce_core']]);
