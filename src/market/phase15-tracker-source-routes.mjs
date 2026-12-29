// Source-routing guide for the user's existing tracker method.
// No route in this table claims an exact match to the inaccessible original tracker page.
const route=(source,url,method,access)=>Object.freeze({source,url,method,access});
const entry=(definition,asOf,kind,limitation,...routes)=>Object.freeze({definition,asOf,kind,limitation,routes:Object.freeze(routes)});
export const TRACKER_SOURCE_ROUTES=Object.freeze({
 vix:entry('S&P 500 옵션 내재변동성 지수 ^VIX 일별 종가','2026-12-28','보고','Yahoo 기존 공개 관측 재사용. 트래커의 실시간 기준시각과는 별도.',
  route('Yahoo Finance','https://finance.yahoo.com/quote/%5EVIX/history/','일별 ^VIX 종가·거래일','기존 수집')),
 sp500_forward_pe:entry('향후 12개월 컨센서스 예상 이익 기준 P/E','2026-12-28','추정','Dollar Liquidity 공개 표시 및 연준 FSR 대안. 실제 트래커 산식/현재판 미대조. 제품 편입 조건이 있는 원표는 링크만.',
  route('Dollar Liquidity','https://dollarliquidity.com/en/valuation/sp-500-forward-pe','일별 NTM 집계 추정','공개 열람'),
  route('Federal Reserve FSR','https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4','월말 장기 대안, 기존 저장 자료','기존 보관')),
 nasdaq100_forward_pe:entry('Nasdaq-100 NTM 예상 이익 기반 P/E','2026-12-28','추정','기존 보관 API/공개판 우선. 공개판과 API 기준 차이 및 트래커 원문 미대조.',
  route('Dollar Liquidity','https://dollarliquidity.com/en/valuation/nasdaq-100-forward-pe','공개 NTM 표시·기존 계정 API 이력 별도','공개 열람')),
 sox_forward_pe:entry('반도체 NTM 예상 이익 기반 P/E','2026-12-28','추정','공개 산출판과 지수 구성종목 중앙값/보고값은 정의가 다름. 동일 SOX 장기 원표·제품용 데이터 이용 조건 미충족. 결제 금지.',
  route('Dollar Liquidity','https://dollarliquidity.com/en/valuation/semiconductor-forward-pe','일별 공개 표시','공개 열람'),
  route('History of Market','https://historyofmarket.com/semi/semi-fwdpe/','독립 공개 이력 표시','공개 열람')),
 cdx_ig:entry('북미 IG 5Y, 현행 시리즈·버전·호가시각·bp 구분','2026-12-28','보고','공개 거래 중앙값은 공식 장마감 딜러 호가 아님. LCH 청산가격 별도. IG47V1 동일 시각 호가 미확보.',
  route('Open-Sourced Rates Observatory','https://irates.today/credit.html','DTCC 공개 거래 스프레드 집계','기존 보관/공개 대안'),
  route('S&P DJI CDX','https://www.spglobal.com/spdji/en/landing/topic/cdx-tradable-cds-indices/','공식 시리즈/지수 정의','공개 안내'),
  route('LCH CDSClear','https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data','청산 가격 별도 보도','공개 참고')),
 cdx_hy:entry('북미 HY 5Y, 가격(pt)과 등가 스프레드(bp) 구분','2026-12-28','보고/환산 추정','공개 거래 가격과 등가 스프레드 분리. HY47V2 동일 호가·시각 미확보. 단위가 불명확한 검색값 미등록.',
  route('Open-Sourced Rates Observatory','https://irates.today/credit.html','DTCC 거래 가격·등가 스프레드 집계','기존 보관/공개 대안'),
  route('S&P DJI CDX','https://www.spglobal.com/spdji/en/landing/topic/cdx-tradable-cds-indices/','공식 시리즈/지수 정의','공개 안내'),
  route('LCH CDSClear','https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data','청산가격 별도 보도','공개 참고')),
 nasdaq100_growth_margin:entry('Nasdaq-100 CY2027 순이익/매출 비율, 동일 구성·판본','미확보 (2026-12-29 조사)','전망 추정','실적 TTM/FY, EPS 성장률, S&P 500 전망으로 대체 금지. 동일 CY2027 분자·분모 공개 자료 미확보.',
  route('ChartRow','https://chartrow.com/nasdaq-100/earnings','SEC 합산 과거 실적, 전망 아님','공개 열람'),
  route('Filings Report','https://www.filings.report/indices/nasdaq-100','기존 보관 구성종목 실적','기존 보관'),
  route('Nasdaq Global Indexes','https://www.nasdaq.com/articles/global-indexes/biweekly-investment-insights/a-market-in-transition','지수 전망·정의 공개 보고, EPS와 순이익률 구분','공개 참고'),
  route('Chart in Motion','https://chartinmotion.com/markets/nasdaq-100-pe/','P/E 표시 12/28로 갱신; CY2027/CY2026 EPS 및 매출 성장 전망, 순이익률 미제공; 성장 전망 독립 기준일 미확인','공개 링크만')),
 hbm_price:entry('세대·용량·제품·스택/GB·현물/LTA/혼합 ASP 분리','기존 보고별 기준일','보고/추정','실제 같은 규격의 비공개 계약 가격·연속 원장 미확보. Silicon Analysts 전체 원장은 Pro 안내, 공개 모델만 참고.',
  route('VLSI Korea','https://market.vlsi.kr/markets/memory/hbm/','HBM 보도·추정','공개 참고'),
  route('TrendForce','https://www.trendforce.com/presscenter/news/Semiconductors','시장 ASP/계약 전망 공개판','공개 참고'),
  route('Silicon Analysts','https://siliconanalysts.com/data/hbm-pricing','자체 모델 추정/공개판, 유료 원장 제외','공개 참고'),
  route('KB증권 / 서울경제','https://en.sedaily.com/business/2026/12/02/memory-inventories-fall-below-10-days-samsung-hbm-prices','12/01 추정·12/02 보도, 삼성 CY2027 혼합 ASP 전망; 실제 HBM4 계약단가 없음','공개 참고'),
  route('VLSI Korea 정의 교차 확인','https://www.vlsi.kr/en/samsung-hbm-asp-150-forecast-en/','12/03 보도, 회사 혼합 ASP 전망과 산업 전망/실제 계약가격 구분','공개 참고'),
  route('MemoryIndex','https://memoryindex.io/methodology','12/29 표시판의 HBM 원천일은 7월/9월; 과거 차트는 재구성 모형, 새 실측으로 미등록','정의 확인만')),
 inventory:entry('공급사 단독/구매처/채널, 완제품 재고 주수·수량 분리','기존 조사 2026-12-29','보고/추정','서버 DRAM 및 eSSD 공급사 별도 주수·수량 미확보. TrendForce 12/16 DRAM 재고 표 원문은 유료(표시 USD 18,000); 무료 요약 정성 자료만. eSSD 분기 표는 출하량·가격이며 재고량 아님. 회사 전체 DIO 및 리드타임은 제품 재고 아님.',
  route('TrendForce','https://www.trendforce.com/presscenter/news/Semiconductors','공급사·수요처 별 재고 공개 보도','공개 참고'),
  route('TrendForce DRAM Market Bulletin 12/16','https://www.trendforce.com/research/download/RP261216WI','공급사·고객사 재고 표 목차 및 정성 요약','유료 원표 제외 (USD 18,000 표시)'),
  route('TrendForce 4Q26 Enterprise SSD Datasheet','https://www.trendforce.com/research/download/RP160412RH','2026-11-26 출하량·ASP·수요 전망 목차, 재고량 아님','공개 목차 확인만'),
  route('KB증권 / Tech Insider','https://tech-insider.org/hbm4-memory-shortage-dram-inventory-2026/','완제품 메모리 공급사 합산·클라우드 구매처 추정','기존 보고'),
  route('UseLuminix','https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/2','회사 회계 재고 및 채널 보도 구분','기존 보고'))
});
export const trackerSourceRoute=id=>TRACKER_SOURCE_ROUTES[id]||null;
