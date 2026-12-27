// DOCUMENTATION ONLY. No observations, credentials, network endpoints invoked, or route activation.
// A candidate can be a definition reference or a rejected proxy, not an approved source.
// Entries hold unattended collection; individually attributed private factual observations may have separate receipts.
export const SOURCE_REVIEW_DATE='2026-12-27';
const link={
 nyTerms:'https://www.newyorkfed.org/privacy/termsofuse',
 nyApi:'https://markets.newyorkfed.org/static/docs/markets-api.html',
 rrp:'https://www.newyorkfed.org/markets/rrp_faq.html',
 srf:'https://www.newyorkfed.org/markets/repo-agreement-ops-faq',
 sofr:'https://www.newyorkfed.org/markets/reference-rates/sofr/',
 blsTerms:'https://www.bls.gov/developers/termsOfService.htm',
 blsGuide:'https://www.bls.gov/ppi/data-retrieval-guide/home.htm',
 blsTable:'https://www.bls.gov/news.release/ppi.t01.htm',
 blsCore3:'https://blsmon1.bls.gov/news.release/ppi.t03.htm',
 blsFaq:'https://www.bls.gov/ppi/faqs/questions-and-answers.htm',
 cme:'https://www.cmegroup.com/markets/equities/nasdaq/e-mini-nasdaq-100/specs',
 cmeLicense:'https://www.cmegroup.com/market-data/distributor/files/cme-group-data-licensing-policy-guidelines-and-non-display-licensing-faq.pdf',
 spTerms:'https://www.spglobal.com/en/terms-of-use',
 dow:'https://www.spglobal.com/spdji/en/methodology/article/dow-jones-averages-methodology/',
 nasdaqLicense:'https://indexes.nasdaqomx.com/home/dataentitlements',
 nasdaqNotice:'https://www.nasdaqtrader.com/TraderNews.aspx?id=DN2026-5',
 nasdaq:'https://indexes.nasdaqomx.com/index/Overview/COMP',
 sox:'https://indexes.nasdaqomx.com/docs/methodology_SOX.pdf',
 ndx:'https://beta.indexes.nasdaq.com/docs/methodology_NDX.pdf',
 cdx:'https://www.spglobal.com/spdji/en/documents/methodologies/sp-cdx-hy-ig-index-rules.pdf',
 hy:'https://fred.stlouisfed.org/graph/?graph_id=1409587',
 vix:'https://cdn.cboe.com/resources/indices/governance/Volatility_Index_Methodology_Cboe_Volatility_Index.pdf',
 cboeTerms:'https://www.cboe.com/terms/',
 fredTerms:'https://fred.stlouisfed.org/legal/terms/',
 trendforceTerms:'https://www.trendforce.com/about/terms',
 finra:'https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics',
 finraTerms:'https://www.finra.org/terms-of-use',
 finraApi:'https://developer.finra.org/sites/default/files/2025-12/FINRA%20-%20API%20Terms%20of%20Service%20%2809-16-2024%29.pdf',
 cnn:'https://www.cnn.com/markets/fear-and-greed',
 cnnTerms:'https://www.cnn.com/terms',
 alt:'https://alternative.me/crypto/fear-and-greed-index/',
 cmc:'https://coinmarketcap.com/api/documentation/pro-api-reference/keyless-public-api/',
 coinbase:'https://www.coinbase.com/legal/market_data',
 cot:'https://www.cftc.gov/MarketReports/CommitmentsofTraders/ExplanatoryNotes/index.htm',
 sec13f:'https://www.sec.gov/rules-regulations/staff-guidance/frequently-asked-questions-about-form-13f',
 ibit:'https://www.ishares.com/us/investor-education/etf-education/etf-premiums-and-discounts',
 spMath:'https://www.spglobal.com/spdji/en/documents/methodologies/methodology-index-math.pdf',
 factset:'https://insight.factset.com/sp-500-earnings-season-update-august-7-2026',
 ndxResearch:'https://www.nasdaq.com/articles/global-indexes/biweekly-investment-insights/earnings-driving-equity-returns',
 trendforce:'https://www.trendforce.com/membership/DRAMeXchange',
 dramKit:'https://img.trendforce.com/Package/2020/01/20200117_121646_DRAMeXchange%20Membership%20Introduction%20Kit_2020%20%28DRAM%20Platinum%2B%29.pdf',
 hbm:'https://www.trendforce.com/research/dram',
 nvidia:'https://www.nvidia.com/en-gb/geforce/graphics-cards/50-series/'
};
const entry=(candidate,definition,rights,blockers,needed,links,reason)=>Object.freeze({
 status:'hold',checkedOn:SOURCE_REVIEW_DATE,candidate,definition,rights,blockers:Object.freeze(blockers),
 needed,links:Object.freeze(links),reason
});
export const HOLD_SOURCE_REVIEW=Object.freeze({
 nasdaq100_futures:entry('CME E-mini Nasdaq-100 (NQ)','개별 선물 정산가 vs 최종 거래가/연속물, 계약월·roll 및 back-adjustment 미확정','CME 정보 라이선스 필요; 비표시 연구·계산도 별도 조건. 표시 허용을 DB 허용으로 보지 않음',['definition','rights'],'NQ/MNQ·연속물 산식·정산시각·이용계약 확인',[link.cme,link.cmeLicense],'CME NQ 정의 후보 확인 · 정산/연속물 및 데이터 라이선스 대기'),
 dow:entry('S&P DJI Dow Jones Industrial Average','30종 주가가중 DJIA; price/total return 판형 분리','S&P DJI 비상업 개인 열람과 역사 DB/파생자료는 별개; 후자 별도 허용 필요',['definition','rights'],'DJIA price 종가 ticker·통화·트래커 일치와 DB/계산 권리',[link.dow,link.spTerms],'CBC뉴스 12/24 개별 종가 보존 · 공식 역사 DB/파생 이용권 및 판형 대기'),
 nasdaq:entry('Nasdaq COMP','Nasdaq 상장 보통주 계열 광범위 지수; NDX와 다름. 가격/총수익 버전 구분','Nasdaq 데이터 entitlement·보안 웹서비스 등 라이선스 경로 명시, 개인 자동 저장 허용 미확정',['definition','rights'],'COMP price 판형·공식 종가 시각·데이터권리 확인',[link.nasdaq,link.nasdaqLicense,link.nasdaqNotice],'CBC뉴스 12/24 COMP 개별 종가 보존 · 공식 원천 entitlement·종가 판형 대기'),
 sox:entry('Nasdaq PHLX SOX','미국 상장 반도체 30종 지수; 가격/총수익 판형 분리','Nasdaq 데이터 entitlement 및 별도 이용권 확인 필요',['definition','rights'],'SOX price 판형·종가·라이선스 확인; SOXX ETF 대체 금지',[link.sox,link.nasdaqLicense,link.nasdaqNotice],'마켓타임스 12/24 개별 종가 보존 · PHLX SOX 가격 판형/데이터 entitlement 대기'),
 hy_spread:entry('ICE BofA US HY OAS (BAMLH0A0HYM2)','미국 투기등급 회사채 옵션조정 스프레드, % 단위의 일별 종가; CDX와 다름','ICE 저작권·재생산/제3자 제공 제한; 기존 자동수집/DB 금지 유지',['rights','definition'],'별도 명시 허용 증명 및 tracker 기준선·단위 대조',[link.hy,link.fredTerms],'ICE/FRED 자동수집·DB 저장 권리 제한 유지 · OAS/트래커 기준선 확인'),
 cdx_ig:entry('S&P DJI CDX.NA.IG / Open-Sourced Rates Observatory 별도 대안','북미 투자등급 5Y on-the-run 공식 지수 호가 아님; 공개 DTCC 거래 스프레드 일별 중앙값(bp) 대안','S&P DJI 역사·파생 이용권 미확인. irates.today 독립 집계는 출처 표기 이용 허용, 개인 2024-09-03~2026-12-24 575 관측 보관',['definition','rights'],'트래커 만기·roll·quote field·기준시각·라이선스 대조; 독립 집계 일일 후속판 별도 검증',[link.cdx,link.spTerms,'https://irates.today/credit.html','https://irates.today/about.html'],'CDX.NA.IG 직접 정기 원표 보류 · 공개 거래 중앙값 대안 575건 보관'),
 cdx_hy:entry('S&P DJI CDX.NA.HY / Open-Sourced Rates Observatory 별도 대안','북미 하이일드 5Y 거래 가격의 등가 스프레드(bp) 환산 대안; 공식 가격·spread·upfront·수익률 혼용 금지','S&P DJI 역사·파생 이용권 미확인. irates.today 독립 집계는 출처 표기 이용 허용, 개인 2024-09-03~2026-12-24 575 관측 보관',['definition','rights'],'트래커 가격/스프레드·단위·series/만기 및 라이선스 대조; 독립 환산 대안의 일일 후속판 검증',[link.cdx,link.spTerms,'https://irates.today/credit.html','https://irates.today/about.html'],'CDX.NA.HY 직접 정기 원표 보류 · 공개 거래 등가 스프레드 대안 575건 보관'),
 vix:entry('Yahoo Finance VIX 표기 (Muse 확인); Cboe 지수','SPX 옵션 기반 30일 기대변동성 지수; VXN 및 선물 정산과 구분','Hansuk 확정 오프라인 개인 비상업 연구 조건 유지; 웹 수집·DB/차트 금지',['scope','rights'],'오프라인 경계 유지, 실대조에서도 웹 원천값 입력 금지',[link.vix,link.cboeTerms],'Cboe VIX/VXN 개인·비상업·오프라인 한정 · 웹 자동 수집/DB 저장 금지'),
 cnn_fear_greed:entry('CNN Business Fear & Greed Index (Muse 확인)','AktienCheck 12/25 독립 보도에 12/24 미국 마감 후 CNN 주식시장 지수 명시; 가상자산 지수와 구분','개별 공개 숫자 사실 1건 개인 보존; CNN 공식 페이지·약관 접근 및 직접 자동수집 권리 미확인',['source','definition','rights'],'원본 지표 및 공식 약관 직접 열람 근거, 산출일/상세 구간 확인; 비공식 endpoint 금지',[link.cnn,link.cnnTerms,'https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026','https://aktiencheck.de/impressum'],'AktienCheck 12/24 보도값 보존 · CNN 공식 시계열 권리와 정의 실대조 보류'),
 margin_debt:entry('FINRA Margin Statistics','월말 결제일 기준 고객 margin 계좌 차변 잔액(USD 백만); free credit과 구분','공식 웹 약관 DB 구축·스크래핑·SW/AI 사용 제한 확인; 공식 Margin Statistics 페이지는 제3주 월간 공표·외부 피드 없음 명시; 별도 허용 확인 안 됨',['rights','definition'],'권리자 명시 허용 및 차변/순잔액 정확 정의·월말 비교 확인',[link.finra,link.finraTerms,link.finraApi],'FINRA 월말 차변 정의 확인 · 기존 자동수집/DB 제한 유지'),
 retail_buying:entry('골드만삭스 모델/JPMorgan 자료 등 웹 추정 (Muse 확인); 해당 관측 보고서 미확인','개인 현물 순매수 추정; CFTC nonreportable futures positions와 불일치','원천 불명; 권리·방법 미확인',['source','definition','rights'],'추정 공급자/시장·일별 또는 기간 순매수·USD/주수·커버리지·판본/권리',[link.cot],'개인 현물 추정 원천/추정 방법·범위 확인 대기'),
 algo_buying:entry('골드만삭스 모델/JPMorgan 자료 등 웹 추정 (Muse 확인); 해당 관측 보고서 미확인','미래 예상 주문·모델 노출·실제 거래 추정은 서로 다름; CFTC 레버리지 포지션 대체 불가','원천 불명; 권리·방법 미확인',['source','definition','rights'],'대상 시장·추정/실제 거래 구분·기간·순액·방법/권리; 12/23 GS 시스템 전략 전망은 실제 순수급 아님',[link.cot,'https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html'],'CTA/알고리즘 순매수 추정의 원천·방법 확인 대기'),
 pension_buying:entry('골드만삭스 모델/JPMorgan 자료 등 웹 추정 (Muse 확인); 해당 관측 보고서 미확인','리밸런싱 예상량 vs 실제 순매수; 13F 보유나 CFTC 포지션 대체 불가','원천 불명; 권리·방법 미확인',['source','definition','rights'],'연기금 범위·실제/예상·기간·통화·원천 및 추정 권리; 12/23 GS 월말 전망과 12/19 GS 연말 전망은 실제 일별 수급이 아니므로 합산 금지',[link.sec13f,link.cot,'https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html','https://en.theblockbeats.news/flash/383706'],'연기금 순매수 추정 원천·실제/예상 정의 대기'),
 institutional_buying:entry('기존 승인 기관 매수도 기록 우선; Muse: 골드만삭스/JPMorgan 등 웹 추정; 해당 관측 보고서 미확인','현물 순매수와 13F 분기 보유, CFTC TFF 파생 포지션은 서로 다른 개념','기존 승인 원천/판본에 한정; 동일 tracker 데이터임을 확인 전 확장 금지',['source','definition','rights'],'기존 정확 보관문서/공급자·시장/순매수/기간·권리 대조; JPM 12/18 분기말 리밸런싱 전망은 일별 실적 아님; 13F 재수집 금지',[link.sec13f,link.cot,'https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html'],'기관 현물 매수 원래 저장판·정의 대기 · CFTC/13F 대체 금지'),
 btc_etf:entry('Farside Investors 공개 미국 현물 BTC ETF 집계 (Muse 웹 추정 방식)','미국 현물 ETF 일별 순유입 전체 합계 USD 백만, AUM/NAV 증감과 구분; 트래커 범위 미대조','공개 단일 관측 사실만 개인 참고; Farside 원표 all rights reserved, 자동 추출/이력 DB 허용 없음; Cointelegraph §3 자동·AI 사용 제한으로 기사 수집 안 함',['rights','definition'],'정확 트래커 ETF 범위 및 자동 수집/역사 권리 별도 확인',['https://farside.co.uk/BTC/','https://cointelegraph.com/terms-of-service'],'개별 집계값 보관 가능, 자동수집·과거 이력 보류'),
 sp500_forward_pe:entry('연준 Financial Stability Report Figure 1.4 (Muse 확인)','향후 12개월 예상 이익 기반 S&P500 집계 P/E, 월말/보고서 마감일; Grant Bishop 대안은 12/18 FactSet 발표 예상 이익 고정 후 12/23 종가로 재산출','LSEG IBES 원천 라이선스 보류; Grant Bishop 약관은 독립 분석 짧은 인용/출처 링크 허용, 단일 추정값 개인 보존',['rights','definition'],'LSEG 시계열·10년 기준선 이용조건 또는 별도 명시 허용 출처',[ 'https://www.federalreserve.gov/publications/2026-november-financial-stability-report-asset-valuations.htm','https://www.federalreserve.gov/disclaimer.htm','https://grantbishop.com/answers/is-the-sp-500-overvalued','https://grantbishop.com/terms'],'Grant Bishop 12/23 대안 추정 보존 · 연준 LSEG 컨센서스 및 역사 자료 보류'),
 sox_forward_pe:entry('DollarLiquidity valuation (Muse 확인)','SOX 예상 실적 P/E, NTM/FY1과 역사 구성 미확정','권리 페이지에서 valuation 라이선스 자료 추출·저장·재차트 금지; NDX 독립 산출 API 예외는 SOX에 적용되지 않음',['rights','definition'],'SOX 자체 산출 API 또는 권리자 별도 허용',[ 'https://dollarliquidity.com/en/license','https://dollarliquidity.com/valuation'],'SOX 선행 P/E 라이선스 자료 · 자동 저장 보류'),
 sp500_growth_margin:entry('SignalFresco (Muse 확인)','분기 성장·순이익률, 실제/예상 및 FactSet 원천 정의 필요','SignalFresco 약관: 출처 표시만으로 재이용 허가가 되지 않으며 각 차트의 개별 권리 정보 적용',['rights','definition'],'원본/차트별 별도 이용권, 분기·실제/전망 정의',[ 'https://signalfresco.com/terms/','https://signalfresco.com/'],'SignalFresco 공급자 확인 · 차트별 이용권/정의 보류'),
 nasdaq100_growth_margin:entry('ChartRow (Muse 확인)','분기 NDX 성장·순이익률; 실제/예상 및 구성 시점 구분','약관: 개인 브라우저 열람만 허용, 모든 자동 접근·대량 DB 저장·제품 데이터 구축 금지',['rights','definition'],'별도 서면 허용 또는 명시 허용 대안 원천',[ 'https://chartrow.com/terms','https://chartrow.com/'],'ChartRow 제3자 데이터 · 자동 접근/DB 명시 제한'),
 dram_price:entry('TrendForce DRAMeXchange (Muse 확인)','DDR 세대·용량·spot/contract·모듈/칩·서버/일반·통화/단위 미확정','별도 회원 역사·계약가격 상품; TrendForce §6(2): 사전 서면 동의 없이 복제·변형·표시 및 crawler 수집 금지(공개 보도도 포함)',['source','definition','rights'],'트래커 정확 품목/표본·현물/계약·주기·원표 라이선스',[link.trendforce,link.dramKit,link.trendforceTerms,'https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december'],'DRAM 규격·spot/contract·회원자료 권리 대기'),
 nand_price:entry('TrendForce DRAMeXchange (Muse 확인)','NAND wafer/칩/기업 SSD, TLC/QLC·용량·단위·spot/contract 구분','별도 회원 역사 가격 상품; §6(2) 사전 서면 동의 없이 복제·변형·표시/크롤링 금지',['source','definition','rights'],'트래커 규격·원표·가격 종류·발표 단위·권리',[link.trendforce,link.dramKit,link.trendforceTerms,'https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december'],'NAND 규격·wafer/SSD·가격 종류·회원자료 권리 대기'),
 hbm_price:entry('Luminix / 매일경제 (Muse 확인)','HBM3E 36GB 12-Hi 스택 · 한국 보도 기반 환산값; 정확한 트래커 규격 미대조','Luminix §6/8 단일 인용/자체 분석 가능, 대량 스크래핑·재판매/경쟁 데이터셋 금지; 개별 보도값 보관과 정기 수집 분리',['rights','definition'],'추가 보도마다 규격·기준일/원문 검증; 자동 수집 근거 별도 확인',[ 'https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1','https://m.mk.co.kr/news/business/12167164','https://www.useluminix.com/terms'],'개별 추정 보도값 보관 가능, 자동수집·과거 이력 보류'),
 gpu_price:entry('Aliteq / GPU Poet eBay 매물 표본 (Muse 확인)','H100 PCIe 80GB 3건 호가 평균, 체결·공식 계약가격 아님; 트래커 SKU 미대조','단일 공개 보도 사실만 개인 연구 저장; 사이트 자동 추출/역사 DB 허용 근거 없음',['rights','definition'],'새 표본·동일 SKU·관측일·공표일 확인, 자동 수집 근거 별도 확인',[ 'https://aliteq.com/h100-price?v=dec27','https://aliteq.com/editorial-policy'],'개별 추정 보도값 보관 가능, 자동수집·과거 이력 보류')
});
export function holdSourceReview(id){return Object.hasOwn(HOLD_SOURCE_REVIEW,id)?HOLD_SOURCE_REVIEW[id]:null;}

// Historical definition candidates; D01 selected FD49104 in recurring-policy, FD49116 remains unselected.
export const CORE_PPI_CANDIDATES=Object.freeze([
 Object.freeze({group:'FD49104',exclusions:Object.freeze(['food','energy']),NSA:'WPUFD49104',SA:'WPSFD49104'}),
 Object.freeze({group:'FD49116',exclusions:Object.freeze(['food','energy','trade-services']),NSA:'WPUFD49116',SA:'WPSFD49116'})
]);
