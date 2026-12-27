# 1단계 기존 수집 우선 확인과 미연결 7종 구분 · 2026-12-28 KST (B90)

## 확인 기준과 범위

- Hansuk 정정: 신규 수집 전에 실제 운영 중인 1단계 수집 항목·기간·필드의 확인 및 기존 저장 재사용. 나스닥100 선물 등 Yahoo 지원 종목 자체를 기존 수집으로 간주하지 않는다.
- [main 운영 HEAD 9b0c3ba](https://github.com/whsmac/investlab-test-pages/commit/9b0c3ba0e838987e4d7f26931fac311d037631b7)의 [실제 Pages workflow](https://github.com/whsmac/investlab-test-pages/blob/9b0c3ba0e838987e4d7f26931fac311d037631b7/.github/workflows/test-yahoo-pages-deploy.yml)는 [pinned source 2930ace](https://github.com/whsmac/investlab-test-pages/commit/2930ace63b03f22d2b69fe176af2472a719b2f53)의 수집 스크립트를 사용한다. 평일 cron 22:17 및 01:17 UTC (한국시간 다음 07:17·10:17, 해당 요일). 개발 branch/미실행 소스가 아니라 실제 workflow 호출과 수집 목록을 비교했다.
- B29 [기존 Pages 산출물](./phase15-existing-published-smoke-20261227.json) 증거 재사용(artifact 17897879247, run 51914047398, 12/26 생성, 12/24 시장 관측). 해당 파일의 원관측값 중복 조회·재검증·재수집하지 않았다.
- 12/28 TEST Supabase 공개 스키마/수집 자료의 메타데이터만 SELECT. `market_price_observations JOIN companies`의 ticker·count·min/max 날짜, `investlab_personal_research_files`의 series_code/provider/rights_status/기간/record_count, `investlab_phase2_documents`의 research_reference 정확 후보 item/series/key 일치 수만 조회. 개인 투자원장·api_key·quote_cache 실제 본문·개별 수치·파일 bytes·소유 식별자 미열람. 권한/RLS·저장·삭제·수정 불변.

## 1단계 실제 경로와 필드

| 기존 경로 | 실제 종목·기간 (코드 요청/보존범위; 모든 관측 보유 주장 아님) | 필드 및 보존 위치 |
|---|---|---|
| [시장동향](https://github.com/whsmac/investlab-test-pages/blob/2930ace63b03f22d2b69fe176af2472a719b2f53/scripts/yahoo_market_trends_test.py) | ^TNX, GC=F, CL=F 1140일; 11개 sector ETF 및 constituent 380일; 원천 5y 일간 요청 | ticker/source_symbol/trading_date/close_price/currency/price_basis, generated_on; 기존 Pages market-trends-public-review.json |
| [시장지수](https://github.com/whsmac/investlab-test-pages/blob/2930ace63b03f22d2b69fe176af2472a719b2f53/scripts/yahoo_market_indices_test.py) | ^GSPC, ^NDX 각 5년 일간(1100행·1650일 최소 조건) | ticker/source_symbol/date/close/unit/currency/price_basis, generated_on; market-index-benchmarks.json |
| [기업 시세](https://github.com/whsmac/investlab-test-pages/blob/2930ace63b03f22d2b69fe176af2472a719b2f53/scripts/yahoo_price_probe_test.py) | MSFT, GOOGL, AMZN, META, TSLA, SPCX 후보, 5y 일간 | trading_date/close_price, ticker/currency/price_basis·보고 메타데이터. TEST 가격테이블 실제 여섯 ticker 관측: 앞 5종 각 2246행(2021-11-19~2026-12-24), SPCX 239행(2026-06-12~2026-12-24); 복수 price_basis 포함 가능, 거래일수로 해석하지 않음 |
| [포트폴리오](https://github.com/whsmac/investlab-test-pages/blob/2930ace63b03f22d2b69fe176af2472a719b2f53/scripts/portfolio_etf_quotes_test.py) / [공용 이력](https://github.com/whsmac/investlab-test-pages/blob/2930ace63b03f22d2b69fe176af2472a719b2f53/scripts/portfolio_history_public.py) | BITU/TQQQ/USD/QLD 및 SOXL/TSLL/PLTR/TSLA 보조, 최대 1840일, 환율 H.10 DEXKOUS 최대 1830일 | ticker/date/close/+as_traded_close/split_factor(해당 확정 행), portfolio-public-history.json |
| [최근 환율](https://github.com/whsmac/investlab-test-pages/blob/2930ace63b03f22d2b69fe176af2472a719b2f53/scripts/recent_usdkrw_history.py) | Yahoo KRW=X 1mo; 지난 40일 이내 완료 관측 | ticker/date/close, recent-usdkrw-history.json; 기존 H.10 경로 보완, 신규 별도 원천 금지 |
| on-demand 현재가 개인 cache | 일반 종목 입력 문법 ^[A-Z][A-Z0-9.-]{0,15}$; ^VIX, NQ=F 불수용; 정기 역사 시계열 아님 | investlab_personal_quote_settings.quote_cache; ticker/close/currency/date/quoteTime/source/kind/session/marketState/fetchedAt. 실제 개인 cache 열람·계정 검증 미실시 |
| [패턴 연구](https://github.com/whsmac/investlab-test-pages/blob/2930ace63b03f22d2b69fe176af2472a719b2f53/scripts/collect_pattern_history.py) | 별도 읽기 연구 NDX/SPX/TSLA/TQQQ/QLD/USD/BITU; 최대 약 20년 요청, 상장일 이후 | date/close, 가용 volume 등; series priceBasis, first/last; DB writes 0. 2.5 작업 아님 |

6개 현재 재사용 판정(SPX/NDX/US10Y/WTI/USDKRW 및 기존 별도 개인 M2) + 보조 금 유지. 1단계 게시 파일의 생성일은 개별 수집시각/원천 판본 아님. 추가 필드는 실제 결측만 보강해야 하고 기간 또는 출처를 새 값으로 소급 추정하지 않는다.

## 미연결 7종 정확 구분 (2026-12-28 검토)

**1단계 운영 경로에서 동일 정의로 정기 수집·보관 확인 0/7.** TEST 공개 가격 테이블에도 두 Yahoo 후보 없음. 연구 문서 research_reference의 110건 중 정확 후보 itemId/seriesId/키 패턴 일치 0(알려지지 않은 키의 존재 여부까지 단정하지 않음). VIX는 별도 과거 원천 보존 파일을 확인했으므로 신규 전체 이력 수집 금지; 아래와 같이 사용 가능 여부를 분리한다.

| 항목 | 기존 자료 확인 | 신규 원천 후보/정확한 남은 조건 |
|---|---|---|
| 나스닥100 선물 | NQ=F 없음, 기존 ^NDX 현물 지수와 다른 시리즈 | Muse [Yahoo NQ=F](https://finance.yahoo.com/quote/NQ=F/) / [CME 사양](https://www.cmegroup.com/markets/equities/nasdaq/e-mini-nasdaq-100/specs) 12/24 트래커 기준. 정산/마지막 거래/연속물 roll 및 이용조건 확인. Yahoo 사전 허가 없는 자동 접근 제한, CME 라이선스 필요 |
| 하이일드 스프레드 | BAMLH0A0HYM2 없음 | [FRED ICE HY OAS](https://fred.stlouisfed.org/series/BAMLH0A0HYM2), 12/23 관측. ICE 원표 재생산/저장 제한 및 FRED 일반/API DB 편입 제한. 기존 CDX.HY 대안과 혼합 금지 |
| 알고리즘/CTA | 일간 순수급 자료 없음 | [Elebank/WallStreetCN 12/22 보도](https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16) 12/21 GS 모델 조건부 1주/1개월 전망. 실제 일별 순매수와 분리, 트래커 시나리오/기간/권리 확인 필요 |
| SOX 선행 P/E | SOX 미래 이익 배수 이력 없음 | [DollarLiquidity](https://dollarliquidity.com/en/valuation/semiconductor-forward-pe), Muse 12/25; [라이선스](https://dollarliquidity.com/en/license) SOX 포함 valuation 원표 추출·저장·재차트 제한. NDX API 예외 SOX 불적용 |
| S&P500 성장·순이익률 | 기존 SPX 가격 및 별도 P/E와 다른 항목 | [SignalFresco](https://signalfresco.com/charts/sp500-revenue-and-margins-in-2027-record-16-4-pct-net-margin-on-9-9-pct-growth/), 12/20 기사/12/18 FactSet CY2027 연간 매출 성장률·마진 추정. 기사 차트 원형 재게시 허용과 기초 FactSet 시계열 DB 허용 별개. 분기 실제/연간 전망 구별 필요 |
| 나스닥100 성장·순이익률 | NDX 가격 및 별도 NDX 선행 PE와 다른 항목 | [ChartRow](https://chartrow.com/nasdaq-100/earnings) 12/24 97개 TTM 공시 실적; Muse 전달 2027 전망 성장률 해당 원문에서 확인 안 됨. [약관](https://chartrow.com/terms) 개인 브라우저 열람, 자동 접근 및 DB 제품 구축 제한 |
| VIX | 1단계 운영 정기 ^VIX 없음. 별도 TEST 개인 연구 파일 FRED VIXCLS 1개, 1990-01-02~2026-12-08, 9,636 records, rights_status NOT_CLEARED (기존 metadata만). 별도 phase2 macro 연구 스크립트에 ^VIX/TNX 코드·aggregate 있지만 운영 workflow 비호출, 완전 저장 종가 시계열 증거 아님 | [Yahoo ^VIX](https://finance.yahoo.com/quote/%5EVIX/) / [Cboe 공식 과거 종가](https://www.cboe.com/tradable-products/vix/vix-historical-data) / [FRED VIXCLS](https://fred.stlouisfed.org/series/VIXCLS). 아래 최신 scope/rights 구분, 기존 보존본 재다운로드 금지, 신규 온라인 입수·표시 조건 확인 |

## VIX Hansuk 최신 지시 (2026-12-28)

Hansuk은 VIX에 관한 기존 개인 비상업 오프라인 제한을 해제하고 트래커 Yahoo 방식 온라인 수집·저장·표시를 요청. 개인 연구·공유 확대 없음 및 중복 금지 유지. **VXN은 기존 오프라인 유지.** 공급자 권리와 사용자 범위는 구별.

- [Yahoo 서비스 약관](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html?.intl=us&.lang=en-US) 공식 색인 확인: 사전 명시 허가 없는 자동 수집/접근 제한. 본문 직접 접근은 이번 웹 조회에서 실패하여 적용지역/예외·이용 허가를 새로 확인하지 못했다. 기존 1단계 Yahoo 수집기 존재 자체를 신규 ticker 허가로 보지 않는다.
- [Cboe Terms](https://www.cboe.com/terms/) 공식 색인 확인: 개인 비상업 열람/인쇄/1부 다운로드 가능하나 그 밖의 전자 저장/표시/전송/재가공 등은 사전 서면 동의 또는 해당 예외 조건. 공식 과거 일별 파일 제공과 온라인 DB/차트 이용 권리는 별도. 사이트의 delayed quote 자동추출 금지도 별도이며 historical file 자체의 일률적 금지로 과장하지 않는다.
- FRED VIXCLS series notes: 일별 close, Copyrighted: Citation Required (Cboe 2016, FRED에 재게재 허가). [FRED terms](https://fred.stlouisfed.org/legal/terms/)는 개인용 출처 표시를 허용하는 안내와 별도로 Full Terms Prohibitions (p), API (l)에서 저장·캐시·아카이브/다른 DB 편입을 제한. 기존 파일의 실제 rights_status도 NOT_CLEARED. 이번에는 원데이터 재접근·재다운로드·공개/개인 DB 값 신규 저장·권리 flag 변경 없음.
- 기존 공용 ticker 수집에는 1.5 신규 VIX 경로를 활성화하지 않았다. 사용자 승인 반영: VIX는 매일 웹 **이용조건 검토**(47개, 6 reuse +24 recurring +17 web-review, offline 0; 신규 시세 확보와 다름). 종전 9개 12/27 판의 VIX offline-only 보존, 12/28 이후 rights-hold/definition-hold/failed/not-checked만 수용. 근거 없이 VIX 신규/동일 관측·성공 receipt, 과거값 주입 금지. VIX 카드에서 사람이 직접 열람할 출처 링크 제공, 아직 값·차트 및 수집 이벤트는 표시 보류. 예전 확정 참고선 20/30의 기준 이력 불변. 
- 권리 확정 후 기존 원천을 먼저 사용할 수 있는지 확인하고 하나의 저장 경로만 연결. Yahoo/Cboe 허가 또는 허용이 명시된 동등 source가 필요; 사용권 허가 없는 직접/간접 자동수집·우회 저장 금지. 영구 확보 불가로 판정하지 않음.

## 상태

40/47 값 연결(6 reuse, 24 recurring, 10 curated 대안), 7 미연결(6 실제 미확보, VIX 과거 보존본 권리·신규 관측/온라인 이용 보류), 17 직접 정기 원천 보류. 등록 59/59, 실계정 37, 실환경 59, 실제 패리티 0/59. 신규 원천 수집/DB 쓰기 0. 자동 첫 실행 예정 12/28 07:30 KST 별도 실행 기록 확인 필요. 2.5/TEST/main/실발송/권한·자격증명·결제·공유 변경 금지.

## B92 최신 후속 · 07:30 이전 독립 단일 사실 보관/연결 (2026-12-28)

Hansuk 재지시: 이용조건 확인 대기만으로 7개 카드의 개인 연구 활용을 중지하지 않음. 직접 원표 자동 접근/제한된 시계열 추출이 아닌, **Hansuk/Muse가 직접 전달한 단일 숫자 사실과 독립 보도 사실의 개인 보존**을 분리. 1단계 7종 운영 경로 없음 및 VIX 기존 FRED 파일의 권리 미확정/중복 수집 금지는 그대로 유지. 최신 카드에 해당 전달/보도 사실을 표시하되 원천 시계열/패리티는 미확정 그대로. 숫자값 자체는 개인 DB에만 저장(공개/공유 확대 없음).

| 항목 | 보존/연결 분류 | 남은 확인 |
|---|---|---|
| NQ 선물 | Muse 12/24 전달값 + Yahoo NQ=F 12/24 일별 이력 단일 비교값; eSignal NQ #F old settle과 전달값 일치 확인 | Yahoo 일별 종가와 전달값 불일치(정산/계약월 및 roll), 데이터 혼합 금지 |
| HY OAS | 12/23 Muse 제공 FRED ICE 단일 사실 | ICE/FRED 직접 원표 자동 이력·전체 기간 불가 |
| VIX | 12/24 InsiderFinance 단일 시장 보도 종가 및 동일 Yahoo ^VIX 공개 검색 사실; 개인 보관, 카드 20/30 참고선 유지 | FRED 기존 9636 records 권리 플래그 불변. 해당 파일·직접 원천 과거 시계열 미연결 |
| CTA | 12/21 GS 모델, 12/22 [Elebank](https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16) 보도, 12/23 JST [조건별 비교 보도](https://daytrading.monster/24hfeed/spx_gamma-x-1v1d3kh), 상승/횡보/하락 1주 시나리오 각각 보존 | 실제 일별 순매수 자료 아님, 합산/실적 누적·대상 기간 변경 금지 |
| SOX forward PE | Muse 12/25 전달 반올림 단일 사실, 원천 링크 | 동일 원천 판본/NTM/FY1 확인 및 직접 시계열 권리 미확정; 원표 추출/재차트 없음 |
| S&P500 성장·마진 | 12/18 FactSet 기반 12/20 SignalFresco 기사 제목의 CY2027 매출 성장 및 순이익률 전망 두 숫자 | 분기 이익 성장/실적 아님. 공식 정기 실적·전망 이력과 구별 |
| NDX 성장·마진 | 사용자 제공 CY2027 이익 성장 전망 단일 사실, ChartRow 링크, 12/28 전달/보관일 별도 | ChartRow 페이지는 12/24 TTM 공시 실제. 전망 원천 기준일과 순이익률 미확인(null); 데이터 합성 금지 |

12/28 07:21 KST 부근 새 개인 연구 문서 7개, 단일 기존 owner exact anchor 3문서/동일 owner 1, 대상 후보 0, 기존 RLS+FORCE RLS true. 한 SQL statement append 7개, 별도 readback exact payload/revision 7/7, owner 1; 기존 내용 수정 및 권한/공유 확대 0. 날짜가 확인된 6개 보도/전망 판과 미확인 NDX 전달 노트를 구별. 판본·출처·기준일/발표일/보관시각·대상연도·추정/보도 종류·결측을 보존. 사용자 실제 로그인/실기기/나란히 대조 미실시. [새 단일 사실 정책](../src/market/phase15-tracker-fact-policy.mjs)·[정확 receipt](../src/market/phase15-tracker-fact-receipts.mjs)·[개인 projection](../src/market/phase15-tracker-facts.mjs).
