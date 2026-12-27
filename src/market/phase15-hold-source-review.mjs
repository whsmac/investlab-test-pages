// DOCUMENTATION ONLY. No observations, credentials, network endpoints invoked, or route activation.
// A candidate can be a definition reference or a rejected proxy, not an approved source.
// All entries remain HOLD until independently verified tracker identity AND source-specific rights.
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
 on_rrp:entry('NY Fed Desk RRP operations','ON RRP 낙찰액(운용일·만기·담보·규모)과 잔액(stock)은 다름','일반 자동 접근·저장 허용 조건 확인; 원천 고지·별도 제한·일반 면책 적용',['definition','schema'],'D02 공식 대안 승인. API operationDate/settlementDate/maturityDate/totalAmtAccepted/operationId 확인. 3년 전용 공지 12건·계획 시험 17건의 날짜/유형/결제/만기/ET 종료시각 사전 판별 준비. 실제 operationId 및 공지 외 예외의 완전 배제 규칙 미확인; 미일치 정규 추정 금지',[link.rrp,link.nyApi,link.nyTerms,'https://markets.newyorkfed.org/static/docs/markets-api.yml','https://www.newyorkfed.org/markets/desk-operations/reverse-repo','https://www.newyorkfed.org/markets/rrp_op_policies.html','https://www.newyorkfed.org/markets/opolicy/operating_policy_260506'],'D02 공식 대안 승인 · 시험 공지 사전 판별 준비 · 실제 정규 식별 미확인'),
 srf:entry('NY Fed Standing Repo operations','운용별 담보 종류별 accepted 합계. 동일일 복수 운용과 시험 거래의 구분 필요','일반 자동 접근·저장 허용 조건 확인; 원천 고지·별도 제한·일반 면책 적용',['definition','schema'],'D03 공식 대안 승인. operationId/operationDate/totalAmtAccepted/details 명세 확인. 3년 전용 공지 12건·계획 시험 17건 사전 판별 준비. 실제 operationId/정규 복수 운용·담보 중복 및 공지 외 예외 완전 식별 미확인',[link.srf,link.nyApi,link.nyTerms,'https://markets.newyorkfed.org/static/docs/markets-api.yml','https://www.newyorkfed.org/markets/desk-operations/repo','https://www.newyorkfed.org/markets/rrp_op_policies.html','https://www.newyorkfed.org/markets/opolicy/operating_policy_260506','https://www.newyorkfed.org/markets/opolicy/operating_policy_260211'],'D03 공식 대안 승인 · 시험 공지 사전 판별 준비 · 정규 복수 운용/실제 ID 미확인'),
 sofr:entry('NY Fed SOFR','국채담보 익일물 거래량 가중 중앙값; 다음 영업일 약 08:00 ET 발표. 지표/평균/지수 분리','별도 reference-rate/DTCC 권리 고지, 면책·면책보상 조건 적용',['rights','definition','schema'],'개인 연구 이용 특수 약관 부담 및 지정 고지 확인, 트래커 일별 SOFR 일치와 정확 API 필드·정정 시각 확인',[link.sofr,link.nyTerms,link.nyApi],'SOFR 일별 정의 확인 · 특수 권리·면책보상/트래커 일치 대기'),
 btc:entry('Coinbase 현물 등 후보(트래커 원천 미확인)','BTC/USD 거래소 현물 종가 vs 복합 기준가격, KRW/USD/UTC/ET 마감 구분','Coinbase 개인 연구 조건부 허용이나 제공 경로별 조건·파생 기준가격 등 제한; 실제 트래커 경로 미확인',['source','definition','rights'],'거래소/벤치마크·통화·일자 마감·조정 방식·개인 API/저장 허용 범위',[link.coinbase],'비트코인 거래소/복합지수·통화·마감·원천 권리 확인 대기'),
 nasdaq100_futures:entry('CME E-mini Nasdaq-100 (NQ)','개별 선물 정산가 vs 최종 거래가/연속물, 계약월·roll 및 back-adjustment 미확정','CME 정보 라이선스 필요; 비표시 연구·계산도 별도 조건. 표시 허용을 DB 허용으로 보지 않음',['definition','rights'],'NQ/MNQ·연속물 산식·정산시각·이용계약 확인',[link.cme,link.cmeLicense],'CME NQ 정의 후보 확인 · 정산/연속물 및 데이터 라이선스 대기'),
 dow:entry('S&P DJI Dow Jones Industrial Average','30종 주가가중 DJIA; price/total return 판형 분리','S&P DJI 비상업 개인 열람과 역사 DB/파생자료는 별개; 후자 별도 허용 필요',['definition','rights'],'DJIA price 종가 ticker·통화·트래커 일치와 DB/계산 권리',[link.dow,link.spTerms],'DJIA 공식 정의 확인 · 역사 DB/파생 이용권 및 판형 대기'),
 nasdaq:entry('Nasdaq COMP','Nasdaq 상장 보통주 계열 광범위 지수; NDX와 다름. 가격/총수익 버전 구분','Nasdaq 데이터 entitlement·보안 웹서비스 등 라이선스 경로 명시, 개인 자동 저장 허용 미확정',['definition','rights'],'COMP price 판형·공식 종가 시각·데이터권리 확인',[link.nasdaq,link.nasdaqLicense,link.nasdaqNotice],'Nasdaq COMP 확인 · 원천 entitlement·종가 판형 대기'),
 sox:entry('Nasdaq PHLX SOX','미국 상장 반도체 30종 지수; 가격/총수익 판형 분리','Nasdaq 데이터 entitlement 및 별도 이용권 확인 필요',['definition','rights'],'SOX price 판형·종가·라이선스 확인; SOXX ETF 대체 금지',[link.sox,link.nasdaqLicense,link.nasdaqNotice],'PHLX SOX 방법론 확인 · 가격 판형/데이터 entitlement 대기'),
 hy_spread:entry('ICE BofA US HY OAS (BAMLH0A0HYM2)','미국 투기등급 회사채 옵션조정 스프레드, % 단위의 일별 종가; CDX와 다름','ICE 저작권·재생산/제3자 제공 제한; 기존 자동수집/DB 금지 유지',['rights','definition'],'별도 명시 허용 증명 및 tracker 기준선·단위 대조',[link.hy],'ICE/FRED 자동수집·DB 저장 권리 제한 유지 · OAS/트래커 기준선 확인'),
 cdx_ig:entry('S&P DJI CDX.NA.IG','북미 투자등급 CDS 바스켓, 반기 roll. 5Y on-the-run 스프레드/가격/총수익 서로 다름','S&P DJI 역사 DB/파생 이용권 필요',['definition','rights'],'만기·series/version·roll·quote field(bp)·기준시각·라이선스 확인',[link.cdx,link.spTerms],'CDX.NA.IG 방법론 확인 · 만기·스프레드·roll·이용권 대기'),
 cdx_hy:entry('S&P DJI CDX.NA.HY','북미 하이일드 CDS 바스켓, 반기 roll. 가격/스프레드/upfront/수익지수 혼용 금지','S&P DJI 역사 DB/파생 이용권 필요',['definition','rights'],'트래커 실제 가격 또는 스프레드·단위·series/만기 및 라이선스 확인',[link.cdx,link.spTerms],'CDX.NA.HY 방법론 확인 · 가격/스프레드·roll·이용권 대기'),
 vix:entry('Cboe VIX','SPX 옵션 기반 30일 기대변동성 지수; VXN 및 선물 정산과 구분','Hansuk 확정 오프라인 개인 비상업 연구 조건 유지; 웹 수집·DB/차트 금지',['scope','rights'],'오프라인 경계 유지, 실대조에서도 웹 원천값 입력 금지',[link.vix,link.cboeTerms],'Cboe VIX/VXN 개인·비상업·오프라인 한정 · 웹 자동 수집/DB 저장 금지'),
 cnn_fear_greed:entry('CNN Fear & Greed Index','CNN 원문과 상세 산식/기간 확인 불가; 가상자산 지수와 구분','공식 페이지·약관 이번 도구로 접근 실패, 자동 저장 권리 미확인',['source','definition','rights'],'원본 지표 및 공식 약관 직접 열람 근거, 산출일/상세 구간 확인; 비공식 endpoint 금지',[link.cnn,link.cnnTerms],'CNN 공식 페이지·약관 접근 미확인 · 비공식 API 대체 금지'),
 margin_debt:entry('FINRA Margin Statistics','월말 결제일 기준 고객 margin 계좌 차변 잔액(USD 백만); free credit과 구분','공식 웹 약관 DB 구축·스크래핑·SW/AI 사용 제한 확인; API 별도 허용 확인 안 됨',['rights','definition'],'권리자 명시 허용 및 차변/순잔액 정확 정의·월말 비교 확인',[link.finra,link.finraTerms,link.finraApi],'FINRA 월말 차변 정의 확인 · 기존 자동수집/DB 제한 유지'),
 retail_buying:entry('실제 tracker 추정 제공자 미확인','개인 현물 순매수 추정; CFTC nonreportable futures positions와 불일치','원천 불명; 권리·방법 미확인',['source','definition','rights'],'추정 공급자/시장·일별 또는 기간 순매수·USD/주수·커버리지·판본/권리',[link.cot],'개인 현물 추정 원천/추정 방법·범위 확인 대기'),
 algo_buying:entry('실제 tracker CTA/알고리즘 추정 제공자 미확인','미래 예상 주문·모델 노출·실제 거래 추정은 서로 다름; CFTC 레버리지 포지션 대체 불가','원천 불명; 권리·방법 미확인',['source','definition','rights'],'대상 시장·추정/실제 거래 구분·기간·순액·방법/권리',[link.cot],'CTA/알고리즘 순매수 추정의 원천·방법 확인 대기'),
 pension_buying:entry('실제 tracker 연기금 추정 제공자 미확인','리밸런싱 예상량 vs 실제 순매수; 13F 보유나 CFTC 포지션 대체 불가','원천 불명; 권리·방법 미확인',['source','definition','rights'],'연기금 범위·실제/예상·기간·통화·원천 및 추정 권리',[link.sec13f,link.cot],'연기금 순매수 추정 원천·실제/예상 정의 대기'),
 institutional_buying:entry('기존 승인 기관 매수도 기록 우선; 실제 tracker 원천 미확인','현물 순매수와 13F 분기 보유, CFTC TFF 파생 포지션은 서로 다른 개념','기존 승인 원천/판본에 한정; 동일 tracker 데이터임을 확인 전 확장 금지',['source','definition','rights'],'기존 정확 보관문서/공급자·시장/순매수/기간·권리 대조; 13F 재수집 금지',[link.sec13f,link.cot],'기관 현물 매수 원래 저장판·정의 대기 · CFTC/13F 대체 금지'),
 btc_etf:entry('ETF/ETP 발행사(IBIT 등) 공식 NAV/설정·환매 자료 후보','순설정·환매 자금흐름 vs AUM/NAV 변화(가격효과 포함), 현물/선물 및 펀드 범위 미확정','발행사/툴 제공자별 역사 자료·자동 보존 조건 미확인',['source','definition','rights'],'대상 ETF/ETP 전 종목·일별 순자금 흐름 산식·시각/통화·원천·권리',[link.ibit],'BTC ETF/ETP 대상·순설정/환매 산식·발행사 권리 대기'),
 sp500_forward_pe:entry('S&P DJI / FactSet 공식 방법론·리서치 후보','NTM forward P/E vs FY1; 추정 EPS 기준·집계·월말 120개 기준값 필요','S&P DJI 및 제3자 컨센서스 역사 DB/파생 라이선스 미확인',['source','definition','rights'],'트래커 공급자·NTM/FY1, 시점별 추정치·동일 기준 120개월·이익 음수 처리',[link.spMath,link.factset,link.spTerms],'S&P 선행 P/E NTM/FY1·컨센서스 권리·10년 평균 정의 대기'),
 nasdaq100_forward_pe:entry('Nasdaq 연구/FactSet 컨센서스 후보','NDX NTM P/E 공개 연구는 제3자 FactSet 사용; FY1과 다름','Nasdaq/FactSet 시계열 재사용·파생/보존 권리 미확인',['source','definition','rights'],'원래 추정 공급자와 NTM/FY1·가중/120개월·판 시각 확인',[link.ndxResearch,link.ndx,link.nasdaqLicense],'NDX 선행 P/E 제3자 컨센서스·10년 평균·권리 대기'),
 sox_forward_pe:entry('Nasdaq SOX 구성 방법론; 컨센서스 공급자 미확인','SOX forward P/E의 NTM/FY1·이익 음수 처리/역사 구성 미확정; SOXX PE 대체 금지','Nasdaq·컨센서스 제3자 권리 미확인',['source','definition','rights'],'실제 SOX 컨센서스 공급자/구성 시점·월말 120개·이용권',[link.sox,link.nasdaqLicense,link.spMath],'SOX 선행 P/E 실제 컨센서스·10년 평균·권리 대기'),
 sp500_growth_margin:entry('S&P DJI/FactSet 자료 후보','분기 매출·EPS 성장 및 순/영업이익률, GAAP/조정, 실제/예상 판본 구분','지수 집계 및 컨센서스 역사자료 권리 미확인',['source','definition','rights'],'공급자·집계/가중·회계 정의·실적/전망 분기 vintage 및 권리',[link.spMath,link.factset,link.spTerms],'S&P 분기 성장/이익률 회계·집계·전망 판본 및 권리 대기'),
 nasdaq100_growth_margin:entry('Nasdaq/FactSet 연구 후보','NDX 분기 매출·EPS 성장/순·영업이익률; 실제/전망 및 구성 시점 구분','Nasdaq 및 컨센서스 원천별 권리 미확인',['source','definition','rights'],'실제 공급자·분기/회계·구성 가중·판본·권리',[link.ndx,link.ndxResearch,link.nasdaqLicense],'NDX 성장/이익률 실제·예상 정의·컨센서스 권리 대기'),
 dram_price:entry('TrendForce DRAMeXchange 후보','DDR 세대·용량·spot/contract·모듈/칩·서버/일반·통화/단위 미확정','별도 회원 역사·계약가격 상품; 자동 보존/표시 허용 근거 없음',['source','definition','rights'],'트래커 정확 품목/표본·현물/계약·주기·원표 라이선스',[link.trendforce,link.dramKit],'DRAM 규격·spot/contract·회원자료 권리 대기'),
 nand_price:entry('TrendForce DRAMeXchange 후보','NAND wafer/칩/기업 SSD, TLC/QLC·용량·단위·spot/contract 구분','별도 회원 역사 가격 상품; 자동 보존/표시 권리 미확정',['source','definition','rights'],'트래커 규격·원표·가격 종류·발표 단위·권리',[link.trendforce,link.dramKit],'NAND 규격·wafer/SSD·가격 종류·회원자료 권리 대기'),
 hbm_price:entry('TrendForce HBM 연구 후보','세대/층수/용량·ASP per Gb vs 계약 단가·추정/실제 구분','HBM datasheet/분기 자료 유료 상품; 가격 시계열 권리 미확정',['source','definition','rights'],'추정 출처·세대/단위/계약/ASP·공표 시점·이용권',[link.hbm,link.trendforce],'HBM 세대·ASP/계약·추정 출처 및 권리 대기'),
 gpu_price:entry('실제 tracker 제공자 미확인; NVIDIA 제품 페이지는 MSRP 참고만','MSRP/현물 소매/서버 GPU 계약/임대 단가와 지역·세금·통화는 서로 다름','트래커 가격 원천 불명; 실제 자동수집/저장 권리 미확인',['source','definition','rights'],'제품/SKU·채널·지역·가격/임대·추정 방법·권리',[link.nvidia],'GPU 원천·제품/가격 유형·추정 방법·권리 대기')
});
export function holdSourceReview(id){return Object.hasOwn(HOLD_SOURCE_REVIEW,id)?HOLD_SOURCE_REVIEW[id]:null;}

// Historical definition candidates; D01 selected FD49104 in recurring-policy, FD49116 remains unselected.
export const CORE_PPI_CANDIDATES=Object.freeze([
 Object.freeze({group:'FD49104',exclusions:Object.freeze(['food','energy']),NSA:'WPUFD49104',SA:'WPSFD49104'}),
 Object.freeze({group:'FD49116',exclusions:Object.freeze(['food','energy','trade-services']),NSA:'WPUFD49116',SA:'WPSFD49116'})
]);
