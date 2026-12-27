# 1.5단계 Hansuk 확인·결정 요청표 — 2026-12-27 KST

기준 [87d3117](https://github.com/whsmac/investlab-test-pages/commit/87d31171479f583174f6109dada4082597541975), 확정 설계 b576ad7, [30종 원천 검토](./phase15-held-source-review-20261227.md), [실대조 진행대장](./phase15-parity-progress-20261226.md). 47 지표 중 6 재사용/11 신규 정기/30 보류, 별도 12 화면, 정식 수용 0/59. 아래는 결정 요청이지 새 승인·수집·실계정 확인의 증거가 아니다. Hansuk 기존 전체 지표 정기수집 및 Supabase 개인 연구 저장 승인 그대로; 다시 포괄 승인받지 않는다. 원천 제공자 허용 불명인 경우 사용자 결정만으로 권리 해제 금지.

## 우선 확인·결정: 첫 자동 실행과 독립

| ID | Hansuk 확인·결정 | 권장안(확정 아님) | 확인 뒤 진행 |
|---|---|---|---|
| D01 | 근원 PPI 원래 제외범위: 식품·에너지 제외 / 식품·에너지·무역서비스 제외 | 첫째 FD49104(WPU/WPS), 전년비 NSA·전월비 SA. 원본 정의가 다르면 원본 우선 | 기존 BLS PPI 단일 수집 경로에 정확 pair만 추가하고 기존 저장 우선; 이용조건/공식 정의·누락 기간 확인 |
| D02 | ON RRP 원본이 일별 ON RRP 낙찰액인지 특정 시점 잔액인지 | NY Fed 공식 당일 overnight accepted amount(십억 USD, 다른 정의 금지); 정확한 운용/만기/시험 구분 | 공식 API 필드·권리·운용일·settlement 명세 확인 후 해당 단일 경로만 |
| D03 | SRF 사용액: 실제 일별 정규 운용 낙찰 합계인지 | 당일 정규 운용 및 담보별 accepted, 전체 합계 중복과 확인된 시험 거래 제외; 단위 확인 | 일내 복수 운용 및 operation ID/시험 구분과 공식 필드/권리 확인 |
| D04 | SOFR 원본이 NY Fed 일별 SOFR(%)인지; 공식 특수 고지·면책/면책보상 조건 확인 가능 여부 | 일별 SOFR, averages/index 아님; 공식 특수 이용조건 확인 및 개인 범위만 | [NY Fed 이용조건](https://www.newyorkfed.org/privacy/termsofuse), [일별 SOFR](https://www.newyorkfed.org/markets/reference-rates/sofr/) 권리/원천 확인 후만 |
| D05 | 가상자산 공포·탐욕의 원래 공급자(Alternative.me / CoinMarketCap / 기타) | Alternative.me 후보, 출처 인접 표시; CMC와 혼동 금지 | [Alternative.me 공식 API 조건](https://alternative.me/crypto/fear-and-greed-index/) 또는 실제 공급자 정의/개인 보존 권리 확인 |
| D06 | 관심목록 1단계 통합원장과 하나로 쓸지, 별도 목록을 요구하는지 | 기존 원장 본인 관심종목 단일 저장본 재사용, 1.5 조회 및 원장 관리 화면 이동. 1단계 저장·편집 유지 | 아래 코드 근거 기반 읽기 전용 연결 구현·합성 검증, 실제 RLS/로그인 검증은 별도 실행 결정 |
| D07 | 연준 브리핑 범주·요약 방식: FOMC 정책발표/의사록/연준 연설 등 원래 tracker 범위 | 공식 Board 정책 발표·의사록·정책 관련 연설/보도자료, 한국어 요약+원문 링크·발표일, 실제 발송 금지 | 원래 범위 확정/공식 원문 및 이용조건 확인, 승인된 기존 판 우선, 추가 실제 공식 원천만 |
| D08 | 실제 본인 계정/트래커 비교 검증 실행 시점·환경(비배포) | 비배포 환경, Hansuk 본인 로그인 후 명시적 본인 읽기만. 관리 계정 조회로 대체 금지 | 13 실제 계정 검증과 59 항목(354칸) 대조; 별도 테스트 계정/권한 변경 없이 가능한 범위부터 |

D01~D05: 원본 확인이 어려울 때 Hansuk이 공식 후보를 별도의 InvestLab 기준으로 채택할지 명시할 수 있다. 원본과 동일함을 확인하지 못하면 대체 지표로 분리 표시하고 트래커 동일 패리티로 판정하지 않는다. 후보 채택만으로 약관·정의·API 경계 확정 또는 수집 실행을 인정하지 않음. 원본 전체 설계 재요청이 아니라 실제 원천/단위/정의 등이 보이는 해당 부분의 링크·화면·설명만 필요. 비밀번호/API 키를 채팅/저장소에 올리지 않음.

## D06 기존 1단계 관심목록 경로의 코드 확인(새로운 사전 근거)

- 현재 **1.5 개발 브랜치에 포함된 기존 1단계 코드** [pilot-ledger-ui.mjs](https://github.com/whsmac/investlab-test-pages/blob/87d31171479f583174f6109dada4082597541975/src/ui/pilot-ledger-ui.mjs#L55-L100)는 관심종목을 `db.watchlist` 배열에서 관리한다. [pilot-ledger.html](https://github.com/whsmac/investlab-test-pages/blob/87d31171479f583174f6109dada4082597541975/pilot-ledger.html#L244-L289)은 동일 원장 전체 payload를 기존 `investlab_pilot_ledger_documents`의 본인 `user_id` 행에 CAS 방식으로 저장하는 코드가 있다. [virtual-trade-simulator.html](https://github.com/whsmac/investlab-test-pages/blob/87d31171479f583174f6109dada4082597541975/virtual-trade-simulator.html#L964-L999) 역시 기존 원장 동일 본인 조회/인증 재확인/원장 검증 후 종목 정보를 사용한다. 이를 별도 관심목록 테이블을 새로 만들기 전 확인해야 할 실제 기존 원장 경로로 식별. 운영 main에서 동일 경로가 실제 배포되었거나 DB 정책/행/실데이터가 확인된 것은 아님(main SHA 파일 조회 404). 추가 원장 실데이터·개인정보 조회 없음.
- 권장 구현 후보: 명시 본인 인증 후 기존 원장의 관심목록 JSON 필드만 조회(원장 잔고·거래·계좌를 내려받지 않음), 본인 키 일치/응답 스키마/정확 종목 유효화/세션 재확인/탭 이탈 해제, 기존 1단계 관리 화면에서만 편집·저장. 별도 목록/저장/동기화·기존 원장 변경 금지. [Supabase JSON select 공식 문서](https://supabase.com/docs/guides/database/json), [select](https://supabase.com/docs/reference/javascript/select), [PostgREST JSON projection](https://docs.postgrest.org/en/latest/references/api/tables_views.html) 확인 2026-12-27: API의 JSON 하위 필드 조회 지원은 확인, 실제 배포 환경/API 권한 지원은 검증 전. `user_id` 필터는 RLS 보안의 대체가 아님. 실제 권한/소유자·RLS/복원 검증은 D08에 별도 묶음. D06 결정 전 새 읽기·쓰기 경로/코드 활성화 없음.
- 별도 관심목록이 요구되면 기존 원장과 두 목록이 필요한 이유/소유권·동기화 정책을 먼저 확정; 새 저장소/DDL/권한 변경 금지 유지.

## 나머지 25개 보류 지표 및 별도 12 화면의 필요한 근거

| 지표 묶음(개수) | 필요한 확인(자료의 수치보다 원천·정의 우선) |
|---|---|
| BTC/NQ 선물/DJIA/Nasdaq Composite/SOX (5) | 거래소/공급자/ticker, 가격·총수익/현물·연속물·roll·마감 기준; 자동수집·보존·파생차트 허용 조건 |
| HY OAS/CDX IG·HY/VIX/CNN 공포탐욕/FINRA (6) | 원천·정확 quote/단위/구간; 이용권리 별도 확인. VIX/VXN 오프라인 개인 연구, ICE/FRED와 FINRA의 자동수집·DB 제한 유지 |
| 개인·알고리즘·연기금·기관 수급, BTC ETF 흐름 (5) | 실제 공급자·시장 범위·순매수/추정/기간·단위·ETF 범위, 원천 사용권. 기존 승인 보존 자료 우선, CFTC·13F 대체 금지 |
| 3개 선행 P/E 및 S&P500·NDX 실적 성장/이익률 (5) | 컨센서스 제공자/NTM·FY1, 회계 정의·GAAP/조정·실적/전망·비중 및 120개월 평균 기준, 역사/파생 데이터 권리 |
| DRAM/NAND/HBM/GPU 가격 (4) | 정확 품목·규격·현물/계약·지역·통화·단위·발표 주기·가격/추정 원표와 권리 |
| SPY/QQQ/DIA/SOXX 히트맵 (별도 4) | 펀드 실제 보유종목 vs 지수 구성, 사용권·같은 날 종목 종가/비중/원판. SEC N-PORT 월별 자료를 일별로 대체 금지 |
| 시장 요약·연준 브리핑 (별도 2) | 시장 요약/브리핑 원래 범위·출처·동일 기준일. D07 연준 먼저 |
| 계약가격 표·밴드/재고·용어 (별도 4) | 서버 DRAM·기업 SSD 분기별 실제 범위 원표·추정 구분/재고 불릿·용어 14개 및 출처·권리 |
| 관심목록 (별도 1), 갱신 상태 (별도 1) | D06/D08; 실제 수집 결과 통과 확인 이후 상태 연결 |

원천 제공자 권리를 확인할 수 없는 항목을 Hansuk의 포괄 승인으로 임의 수집하지 않는다. 유료 결제/계정/권한·공유 확대/TEST 배포/main 병합/2.5 화면/실제 발송 금지 유지.

## Hansuk 추가 확정 · 배치 59 (2026-12-27)
공식 지표는 형님과 동일한 출처 및 기준일, 공식 일간 시세 없는 자료는 웹 보도·추정값(링크/기준일/값 성격 명시). 기존 개인연구 저장/중복 방지/공유 확대 금지. D04 SOFR 직접 뉴욕연준 공식 공표 금리 및 필수 고지 적용으로 연결·저장 완료. FRED 자체 API/MCP 저장 제한으로 직접 원기관 사용; M2는 기존 H.6 저장본 유지. D02/D03 정규·시험/단위/담보범위 및 ICE/FINRA·민간 보도 권리 제한은 별도 근거 필요. D08 실제 계정 및 환경은 계속 보류. [개발 기록](./phase15-development-record-20261226.md).

## Hansuk 정정 · 배치 61 (2026-12-27)
형님 트래커 방식으로 보류 값을 적극 연결; 개인 연구/재사용/공유 금지 유지. D02/D03 직접 뉴욕연준 공식 허용 원천에 시험 포함 당일 낙찰액 대안 구현 및 747+747행 실제 저장/독립 readback 완료. 이 선택은 잔액/정규 SRF 동일 판정이 아님. 정규 판별은 기존 gate 유지. 이용권 명시 제한 있는 FINRA/ICE/FRED/TrendForce 및 오프라인 VIX/VXN은 취급 제한 자체를 사용자 지시로 우회하지 않으며, 수집이 가능한 출처/정의부터 계속 진행. D08 검증 보류.
