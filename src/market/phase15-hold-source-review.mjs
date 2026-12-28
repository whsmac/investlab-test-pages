import {VIX_SCOPE_REVIEW_ON,VIX_YAHOO_QUOTE,VIX_YAHOO_TERMS,VIX_FRED_SERIES,VIX_CBOE_HISTORY,VIX_HOLD_REASON,VIX_OFFLINE_FILE_NOTE,VIX_B185_SOURCE_NOTE} from './phase15-vix-policy.mjs';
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
const entry=(candidate,definition,rights,blockers,needed,links,reason,checkedOn=SOURCE_REVIEW_DATE)=>Object.freeze({
 status:'hold',checkedOn,candidate,definition,rights,blockers:Object.freeze(blockers),
 needed,links:Object.freeze(links),reason
});
export const HOLD_SOURCE_REVIEW=Object.freeze({
 nasdaq100_futures:entry('Yahoo Finance NQ=F / CME / Trading-Commodity / MarketParquet','B151 제공자 근월물 15거래일 Close, B156 비율 롤 조정 연속 정산가 기준 연간 집계 19개; 실제 원정산가·Yahoo 롤 정의·트래커와 비동등','개별 공개 요약 사실 개인 장치만; MarketParquet 무료 일별 최근 1년은 계정/API 키, 전체 일별 유료, 원파일 재배포 금지; 새 계정/유료 접근 없음',['definition','rights'],'원천 근월물/롤·정산 정의 및 장기 일별 자료 확보; 연간 요약과 일별 데이터·3년 변화 별도',['https://finance.yahoo.com/quote/NQ=F/',VIX_YAHOO_TERMS,link.cme,link.cmeLicense,'https://trading-commodity.com/download/nq/','https://trading-commodity.com/terms/','https://marketparquet.com/data/futures/nq','https://marketparquet.com/data/futures/continuous','https://marketparquet.com/license','https://marketparquet.com/pricing','https://marketparquet.com/guides/free-nq-mnq-futures-historical-data','https://www.cmegroup.com/market-data/daily-bulletin.html'],'B156 연간 19개·B151 근월물 15개; B157 최신 공개 일봉 12/24 동일 종가 확인(신규 관측 0), CME 직접 503 · 정확한 장기 일별/트래커 미대조','2026-12-29'),
 dow:entry('S&P DJI Dow Jones Industrial Average','30종 주가가중 DJIA; price/total return 판형 분리','S&P DJI 비상업 개인 열람과 역사 DB/파생자료는 별개; 후자 별도 허용 필요',['definition','rights'],'DJIA price 종가 ticker·통화·트래커 일치와 DB/계산 권리',[link.dow,link.spTerms],'CBC뉴스 12/24 개별 종가 보존 · B146 FRED DJIA 개인 파일 759관측일 확인 · 온라인 정식 판형/DB 이용권 별도'),
 nasdaq:entry('Nasdaq COMP','Nasdaq 상장 보통주 계열 광범위 지수; NDX와 다름. 가격/총수익 버전 구분','Nasdaq 데이터 entitlement·보안 웹서비스 등 라이선스 경로 명시, 개인 자동 저장 허용 미확정',['definition','rights'],'COMP price 판형·공식 종가 시각·데이터권리 확인',[link.nasdaq,link.nasdaqLicense,link.nasdaqNotice],'CBC뉴스 12/24 COMP 개별 종가 보존 · B146 공식 TXT 245거래일과 FRED COMP 759거래일 확인 · 온라인 entitlement 별도'),
 sox:entry('Nasdaq PHLX SOX','미국 상장 반도체 30종 지수; 가격/총수익 판형 분리','Nasdaq 데이터 entitlement 및 별도 이용권 확인 필요',['definition','rights'],'SOX price 판형·종가·라이선스 확인; SOXX ETF 대체 금지',[link.sox,link.nasdaqLicense,link.nasdaqNotice],'마켓타임스 12/24 개별 종가 보존 · B146 FRED PHLX SOX 759관측일 확인 · 온라인 entitlement 별도'),
 hy_spread:entry('ICE BofA US HY OAS (BAMLH0A0HYM2)','미국 투기등급 회사채 옵션조정 스프레드, % 단위의 일별 종가; CDX와 다름','ICE 저작권·재생산/제3자 제공 제한; 기존 자동수집/DB 금지 유지',['rights','definition'],'별도 명시 허용 증명 및 tracker 기준선·단위 대조',['https://fred.stlouisfed.org/series/BAMLH0A0HYM2',link.fredTerms,'https://equibles.com/economicdata/bamlh0a0hym2/2023-12-22','https://alfred.stlouisfed.org/release?rd=2026-12-25&rid=209'],'B146 ICE/FRED 개인 파일 786관측일 확인(3년 시작값 부족) · B168 두 공개 기준점 개인 참고판(이전 2차, 최신 ALFRED), 시계열 병합 없음 · 자동수집·DB 제한 유지, 트래커 기준선 별도','2026-12-29'),
 cdx_ig:entry('S&P DJI CDX.NA.IG / Open-Sourced Rates Observatory 별도 대안','북미 투자등급 5Y on-the-run 공식 지수 호가 아님; 공개 DTCC 거래 스프레드 일별 중앙값(bp) 대안','S&P DJI 역사·파생 이용권 미확인. irates.today 독립 집계는 출처 표기 이용 허용, 개인 2024-09-03~2026-12-24 575 관측 보관',['definition','rights'],'트래커 만기·roll·quote field·기준시각·라이선스 대조; 독립 집계 일일 후속판 별도 검증',[link.cdx,link.spTerms,'https://irates.today/credit.html','https://irates.today/about.html'],'CDX.NA.IG 직접 정기 원표 보류 · 공개 거래 중앙값 대안 575건 보관'),
 cdx_hy:entry('S&P DJI CDX.NA.HY / Open-Sourced Rates Observatory 별도 대안','북미 하이일드 5Y 거래 가격의 등가 스프레드(bp) 환산 대안; 공식 가격·spread·upfront·수익률 혼용 금지','S&P DJI 역사·파생 이용권 미확인. irates.today 독립 집계는 출처 표기 이용 허용, 개인 2024-09-03~2026-12-24 575 관측 보관',['definition','rights'],'트래커 가격/스프레드·단위·series/만기 및 라이선스 대조; 독립 환산 대안의 일일 후속판 검증',[link.cdx,link.spTerms,'https://irates.today/credit.html','https://irates.today/about.html'],'CDX.NA.HY 직접 정기 원표 보류 · 공개 거래 등가 스프레드 대안 575건 보관'),
 vix:entry('Yahoo Finance ^VIX (Muse 확인) / Cboe 공식 지수 / 기존 FRED VIXCLS','SPX 옵션 기반 30일 기대변동성 지수의 일별 종가; VXN 및 선물 정산과 구분','Hansuk 12/28 개인 연구 온라인 이용 승인(공유 확대 없음). Yahoo 사전 허가 없는 자동 접근 제한; Cboe 개인 열람·1부 다운로드 외 전자 검색시스템 저장/표시 등 사전 서면 동의 조건. FRED 일반/API 저장·DB 편입 제한; 기존 VIXCLS 파일 NOT_CLEARED.',['rights'],'1단계 실제 정기 수집에 ^VIX 없음. '+VIX_OFFLINE_FILE_NOTE+' · '+VIX_B185_SOURCE_NOTE+' · 기존 보존본 중복 수집 및 온라인 원자료 연결 금지.',[VIX_YAHOO_QUOTE,VIX_YAHOO_TERMS,link.cboeTerms,link.vix,VIX_CBOE_HISTORY,VIX_FRED_SERIES,link.fredTerms],VIX_HOLD_REASON,VIX_SCOPE_REVIEW_ON),
 cnn_fear_greed:entry('CNN Business / AktienCheck / Darthh / Feargreedflow 공개 2차 판본 (B151/B152)','CNN 주식시장 지수, BTC 지수와 구분; Darthh 공개 2차 아카이브 소수점 값과 점수 기반 구간, CNN 공식 원천 미대조','Darthh 및 Feargreedflow 공개 CSV 이용 허용 표기; 상류 원자료 라이선스 별개·제품 내 자동 수집 없음; 기존 CNN 직접 418 응답',['source','definition','rights'],'동일 지표 최신 원판·타임스탬프·정의 대조; B151 과거 아카이브 2026-08-14 종료로 최신 아님',[link.cnn,link.cnnTerms,'https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026','https://aktiencheck.de/impressum','https://github.com/Darthh/fear-and-greed-index-data','https://feargreedflow.com/data','https://feargreedflow.com/terms'],'B152 공개 직접 CSV 752행, 12/28 장중행 별도 · B151과 겹치는 657행 중 47행 차이 · 합성/공식 최신 및 정식 원표 보류','2026-12-28'),
 retail_buying:entry('골드만삭스 모델/JPMorgan 자료 등 웹 추정 (Muse 확인); 해당 관측 보고서 미확인','개인 현물 순매수 추정; CFTC nonreportable futures positions와 불일치','원천 불명; 권리·방법 미확인',['source','definition','rights'],'추정 공급자/시장·일별 또는 기간 순매수·USD/주수·커버리지·판본/권리',[link.cot],'개인 현물 추정 원천/추정 방법·범위 확인 대기'),
 algo_buying:entry('Goldman Sachs Futures Sales Strats / 공개 보도 (Muse)','Goldman Sachs 모델 조건부 1주/1개월 전망(보고), Nomura/CFTC/실제 매수와 비동등. B142 12/18·21 1주 6건 재사용, B155 새 1개월 보도 3건; 원 메모 전체·정확 일자 미확인','공개 보도 개별 사실 개인 장치만; 정기 원자료 접근/원판 저장 아님',['definition','rights'],'메모 발행일·보도일·대상 시장·시나리오·기간별 판본 일치 확인; 주간 공개 보도 누적, 트래커 누적 대조 필요',['https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16',link.cot,'https://hedgeweek.com/news/hedge-funds-and-ctas-support-s-p-500-rebound-goldman-sachs-says','https://www.bitget.com/news/detail/12560606265280','https://www.macrostream.ai/articles/6b29e398cdb682e4b86f4504'],'B155 1개월 공개 전망 참고만 · 공식 일별 실제 순매수/원 메모·정기 수집 미확인','2026-12-29'),
 pension_buying:entry('골드만삭스 모델/JPMorgan 자료 등 웹 추정 (Muse 확인); 해당 관측 보고서 미확인','리밸런싱 예상량 vs 실제 순매수; 13F 보유나 CFTC 포지션 대체 불가','원천 불명; 권리·방법 미확인',['source','definition','rights'],'연기금 범위·실제/예상·기간·통화·원천 및 추정 권리; 12/23 GS 월말 전망과 12/19 GS 연말 전망은 실제 일별 수급이 아니므로 합산 금지',[link.sec13f,link.cot,'https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html','https://en.theblockbeats.news/flash/383706'],'연기금 순매수 추정 원천·실제/예상 정의 대기'),
 institutional_buying:entry('기존 승인 기관 매수도 기록 우선; Muse: 골드만삭스/JPMorgan 등 웹 추정; 해당 관측 보고서 미확인','현물 순매수와 13F 분기 보유, CFTC TFF 파생 포지션은 서로 다른 개념','기존 승인 원천/판본에 한정; 동일 tracker 데이터임을 확인 전 확장 금지',['source','definition','rights'],'기존 정확 보관문서/공급자·시장/순매수/기간·권리 대조; JPM 12/18 분기말 리밸런싱 전망은 일별 실적 아님; 13F 재수집 금지',[link.sec13f,link.cot,'https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html'],'기관 현물 매수 원래 저장판·정의 대기 · CFTC/13F 대체 금지'),
 btc_etf:entry('Farside Investors 공개 미국 현물 BTC ETF 집계 (Muse 웹 추정 방식) / CoinBoss 공개 API 대안','미국 현물 ETF 일별 순유입 전체 합계 USD 백만, AUM/NAV 증감과 구분; 트래커 범위 미대조','공개 단일 관측 사실만 개인 참고; Farside 원표 all rights reserved, 자동 추출/이력 DB 허용 없음; Cointelegraph §3 자동·AI 사용 제한으로 기사 수집 안 함',['rights','definition'],'정확 트래커 ETF 범위 및 자동 수집/역사 권리 별도 확인',['https://farside.co.uk/BTC/','https://cointelegraph.com/terms-of-service','https://www.coinboss.com/api-docs/reference/etf-flows','https://www.coinboss.com/terms'],'B147 CoinBoss 개인 1회 실제 758관측행 · Farside 표본 15/15 일치, 전체 누계 차이 · 동일 원표/정기수집 별도'),
 sp500_forward_pe:entry('연준 Financial Stability Report Figure 1.4 (Muse 확인)','향후 12개월 예상 이익 기반 S&P500 집계 P/E, 월말/보고서 마감일; Grant Bishop 대안은 12/18 FactSet 발표 예상 이익 고정 후 12/23 종가로 재산출','LSEG IBES 원천 라이선스 보류; Grant Bishop 약관은 독립 분석 짧은 인용/출처 링크 허용, 단일 추정값 개인 보존',['rights','definition'],'LSEG 시계열·10년 기준선 이용조건 또는 별도 명시 허용 출처',[ 'https://www.federalreserve.gov/publications/2026-november-financial-stability-report-asset-valuations.htm','https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4','https://www.federalreserve.gov/disclaimer.htm','https://grantbishop.com/answers/is-the-sp-500-overvalued','https://grantbishop.com/terms'],'Grant Bishop 12/23 대안 추정 보존 · B148 연준 FSR/LSEG 실제 442개월 공개 원표 개인 파일 확인 · 온라인/트래커 판형 별도'),
 sox_forward_pe:entry('DollarLiquidity / History of Market (B150) / Corgi·MarketWatch·Alger 공개 보고 (B157)','SOX NTM 컨센서스 주별/자체 일별 산출판 별도 · B157 Bloomberg/FactSet 보도 8개 참고점 및 평균 1개, 같은 기준일 판본 차이 분리 · 트래커 미대조','DollarLiquidity 라이선스 자료 추출·저장·재차트 불가; History of Market 출처 명시 열람/인용 가능, 제품·데이터/코드 편입은 별도 라이선스 필요; B157 개별 공개 보도 사실 개인 파일만(원표·재배포 아님)',['rights','definition'],'현 공개 원천 직접 열람 링크 이용 · 다른 출처의 동일 정의 원자료 또는 권리자 허용 근거 확보',[ 'https://dollarliquidity.com/en/license','https://dollarliquidity.com/en/valuation/semiconductor-forward-pe','https://historyofmarket.com/semi/semi-fwdpe/','https://historyofmarket.com/license/data/','https://corgiam.com/blog/chip-sell-off-lithography-ai-photonics','https://www.marketwatch.com/story/chip-stocks-are-the-cheapest-theyve-been-in-nearly-seven-years-how-low-is-too-low-7edd732d','https://www.alger.com/Pages/OnTheMoney.aspx?pageLabel=AOM-When-the-Chips-Are-Down'],'B150 원표 구조만 확인 · B157 개인 보고 8점·평균 1개 별도 표시; 장기 연속 원표/온라인 미연결','2026-12-29'),
 sp500_growth_margin:entry('SignalFresco (Muse 확인)','Muse 제공 페이지는 FactSet CY2027 연간 매출 성장/순이익률 전망(12/18 추정, 12/20 기사); 분기 실적 또는 이익 성장률과 다름','해당 페이지 원형 차트 재게시 조건과 FactSet 기초 데이터 권리는 별개; 개별 시계열 DB 허용 확인되지 않음',['rights','definition'],'연간 전망 별도 판형, 기초 데이터 권리 및 트래커 비교 기준 확인',[ 'https://signalfresco.com/terms/','https://signalfresco.com/charts/sp500-revenue-and-margins-in-2027-record-16-4-pct-net-margin-on-9-9-pct-growth/','https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf?mod=article_inline'],'B149 FactSet 12/18 실제 보고판 연간 순이익률 12개/매출 전망 2개 확인 · 분기/수정판 이력 별도','2026-12-28'),
 nasdaq100_growth_margin:entry('ChartRow / Filings Report (Muse 재인수)','ChartRow TTM/FY 실적은 자체 SEC 공시 합산 계산, Nasdaq 공식/전망 아님. B153 현재 구성 90/99개 분기 실적 69분기 별도. B142 CY2027 EPS 전망 4건 재사용; 매출 전망 별도 Chart in Motion 공개 화면(자체 계산, CY2027/CY2026), 트래커 동일 순이익률 전망 미확인','ChartRow 자동 접근/저장 제한; B153 공개 사실 개인 장치만, 제3자 데이터 재배포 조건 안내; Chart in Motion 시장 데이터 복제·재배포 제한(링크만)',['rights','definition'],'트래커 동일 CY2027 순이익률·매출 전망 원문/판본 누적 대조; EPS에서 마진 역산 금지',['https://chartrow.com/terms','https://chartrow.com/nasdaq-100/earnings','https://www.filings.report/indices/nasdaq-100','https://www.filings.report/datasets','https://chartinmotion.com/markets/nasdaq-100-pe/','https://chartinmotion.com/legal/terms/'],'CY2027 동일 전망 원천 미확인 · B142 EPS 및 B153 실제 분기 자료 별도','2026-12-29'),
 hbm_price:entry('VLSI Korea / TrendForce / Silicon Analysts / 보도 (Muse)','B142 현물·혼합 ASP 전망, B143 LTA 환산, B154 원통화 범위 재사용. B155 Silicon Analysts 자체 추정 2종 USD/GB(매출 역산/계약 스택 혼합); 실제 계약 원표/동일 규격 아님','공개 보도 개인 사실만; Silicon Analysts 전체 원장 Pro, 공개 모델만 별도, 결제/자동 추출/재배포 없음',['rights','definition'],'세대·용량·단위(GB/Gb/스택)·LTA/현물/혼합 ASP/모델 판본 분리; 정확 원가·동일 트래커 누적 대조', ['https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1','https://m.mk.co.kr/news/business/12167164','https://www.useluminix.com/terms','https://view.asiae.co.kr/article/2025122909401938862','https://news.nate.com/view/20260831n28333','https://market.vlsi.kr/markets/memory/hbm/','https://siliconanalysts.com/data/hbm-pricing','https://siliconanalysts.com/data/hbm-pricing/methodology'],'B155 공개 자체 모델 2건/실제 계약가와 비동등 · 자동수집/동일 원표 보류','2026-12-29'),
 gpu_price:entry('Aliteq / GPU Poet eBay 매물 표본 (Muse 확인)','H100 PCIe 80GB 3건 호가 평균, 체결·공식 계약가격 아님; 트래커 SKU 미대조','단일 공개 보도 사실만 개인 연구 저장; 사이트 자동 추출/역사 DB 허용 근거 없음',['rights','definition'],'새 표본·동일 SKU·관측일·공표일 확인, 자동 수집 근거 별도 확인',[ 'https://aliteq.com/h100-price?v=dec27','https://aliteq.com/editorial-policy','https://gpudojo.com/h100-pcie','https://gpudojo.com/terms','https://glassit.co/price-history/newegg/nvidia-h100-80gb-hbm2e-pcie-express-gpu-graphics-card-new/1695946793','https://ccir.io/hardware'],'B149 GPUDojo 매물 호가 원표 17일·22개 관측 · B169 Newegg 단일 상품 공개 설명 6점 및 CCIR 중고 거래·호가 별도 집계 · 원표/정식 계약가/자동수집 별도','2026-12-29')
});
export function holdSourceReview(id){if(['retail_buying','pension_buying','institutional_buying'].includes(id))return null;return Object.hasOwn(HOLD_SOURCE_REVIEW,id)?HOLD_SOURCE_REVIEW[id]:null;}

// Historical definition candidates; D01 selected FD49104 in recurring-policy, FD49116 remains unselected.
export const CORE_PPI_CANDIDATES=Object.freeze([
 Object.freeze({group:'FD49104',exclusions:Object.freeze(['food','energy']),NSA:'WPUFD49104',SA:'WPSFD49104'}),
 Object.freeze({group:'FD49116',exclusions:Object.freeze(['food','energy','trade-services']),NSA:'WPUFD49116',SA:'WPSFD49116'})
]);

