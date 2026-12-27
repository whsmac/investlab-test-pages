# InvestLab 1.5단계 독립 개발 기록 · 배치 01
- 기준일: 2026-12-26 KST. Hansuk 새 대화 착수 지시.
- 공식 설계: [b576ad7](https://github.com/whsmac/investlab-test-pages/commit/b576ad7), [1.5 상세 설계](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md), [패리티 체크리스트](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-25-tracker-parity-checklist-20261225.md), [요구사항](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-25-requirements-design-20261225.md).
- 시작 시 [2단계 HEAD 7f08694](https://github.com/whsmac/investlab-test-pages/commit/7f08694971afc20c2d5c7272f63cec567514375a), [인수인계](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/DEVELOPMENT_HANDOFF.md): 371/587, 핵심 57/73, 운영수용 0; 08~14 v1 시안 제출·개별 미확정. 이 수치/브랜치는 변경하지 않음.
- [main 9b0c3ba](https://github.com/whsmac/investlab-test-pages/commit/9b0c3ba0e838987e4d7f26931fac311d037631b7)의 기존 게시 작업 설정은 구현 소스 [2930ace](https://github.com/whsmac/investlab-test-pages/commit/2930ace63b03f22d2b69fe176af2472a719b2f53)를 읽는다. 1.5 전용 브랜치의 부모로 이 1단계 핫픽스 구현 소스 사용. 운영 사이트·main·2단계와 분리. 개발만, PR/배포 없음.
- 1.5 수용 원장: 지표 47 (39+8), 체크리스트 I 4 + J 8 = 화면 항목 12, 총 59. 금·11개 기존 업종은 별도 보조. 표시/자료/이력/해석/갱신/저장 6개 기준을 모두 충족해야 반영 완료. 형님 실화면 대조는 최종 운영수용.
- 시작/종료 완전 패리티 0/59 → 0/59 (순증 0; 등록/표시/기존 읽기 경로 연결 부분 성과). 기존 2단계 587/73 원장과 별개.

## 배치 계획
1. 47 지표 등록, 12 화면 섹션, 공통 읽기 모델, 전역 6기간, 기존 데이터 재사용. (이번)
2. 유형별 계산, 참조선/구간, 실제 데이터 범위 대조 및 기존 FX/공통 원천 연결, 4/13/52주 변화 등. 미확인 기준은 보류.
3. 이미 허용된 저장본·수집의 구체적인 범위와 필드 대조, append-only 판본 및 실패 상태, 권리 허용 실제 연결·저장. 신규 수집/권리 미확인/DB 구조 변경은 보류.
4. 브리핑 2종, 히트맵 4종과 breadth, 사용자별 관심목록. 기존 권한 유지.
5. DRAM/SSD 분기 원표/밴드·전망·라벨 경계, 재고·요약·용어 풀이.
6. 59개 패리티·필수 회귀·모바일·실자료 검증. 사용자 나란히 대조와 별도 배포 승인.

## 재사용 범위 확인 (수집 또는 원자료 재검증 없음)
출처는 기존 main 게시 설정과 2930ace 구현/수집 정의. 내용은 스키마·경로·주기·설정만 확인하였다. 시세 파일을 내려받거나 값을 대조하지 않았다.

| 항목 | 이미 존재하는 단일 경로/범위 정의 | 처리 및 진짜 누락 |
|---|---|---|
| 미국 10년물/WTI/금 | [기존 시장동향 collector](https://github.com/whsmac/investlab-test-pages/blob/2930ace/scripts/yahoo_market_trends_test.py), 기존 게시 `data/market-trends-public-review.json` 일별 close, collector 최대 1140일 필터 | 기존 loader/Map 재사용, 추가 수집 없음. 관측 수집시각·version·장기 coverage 실제 미확인. |
| SPX/NDX | [기존 지수 collector](https://github.com/whsmac/investlab-test-pages/blob/2930ace/scripts/yahoo_market_indices_test.py), `data/market-index-benchmarks.json` (지수 일별 close, 5년 후보 요구) | 기존 지수 loader/Map 읽기, ETF 대체 금지. 추가 수집 없음. 원본 버전/수집시각 없음. |
| 11개 업종 대표 종목 | [기존 모델](https://github.com/whsmac/investlab-test-pages/blob/2930ace/src/market/market-trends-model.mjs), 위 시장 동향 게시본; collector 최대 380일 | 기존 Map 재사용, 6기간 조회; 자료 미달은 빈칸. 기존 시각화 가중치는 실제 종목 비중 아님. |
| USDKRW | [기존 포트폴리오 이력](https://github.com/whsmac/investlab-test-pages/blob/2930ace/src/ui/pilot-portfolio-history-ui.mjs), `portfolio-public-history.json` H.10 DEXKOUS + `recent-usdkrw-history.json` 신규 공백만 보충 | 기존 합성/출처 규칙 및 공통 모듈 분리 필요; 별도 재수집 없음. 기존 포트폴리오 로직은 변경하지 않음. |
| M2, 하이일드, FINRA, 기관 매수 및 승인 미국 지표 | [개발 인수인계](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/DEVELOPMENT_HANDOFF.md) 기존 승인·권리 제한 및 재사용 조건 | 저장본, 기간, 필드와 공식 자료 식별 추가 대조 뒤 허용 범위만 연결. HY/FINRA 자동수집·DB 저장 금지 유지. VIX/VXN 오프라인 연구 한정, 온라인 값 없음. |

## 구현
- `src/market/phase15-registry.mjs`: 47+금, 비지표 12; 필드 계약, 후보 원천/주기, 저장·이력 요구, 알려진 기준선 버전/미확인 기준. 후보는 공식 문서/권리/원천 판본 확인 전 연결하지 않음.
- `src/market/phase15-model.mjs`: 기존 시장동향/지수 loader 1회씩, 오류 독립 처리, 실제 달력 기간과 1일 직전 관측, 월말 clamp, 기간 시작 관측 부족/주기 제한, 단위별 변화, 지수화. 기존 loader의 일반 파싱은 그대로이고 재수집·추가 원자료 검증은 하지 않음.
- `market-trends.html`, `src/ui/phase15-market-trends.mjs`: 기존 1단계 메뉴 유지, 상단 브리핑 자리/핵심 지표/축별 전 항목/계약가격·재고/히트맵/관심종목/갱신 상태. 현재/마지막 관측값·기준일·출처·변화·상태, 상세 차트/스파크라인, 원시 방향 색상, 실제 날짜 간격; 데이터 없는 지표/섹션은 보류/미구현 명시. 10년물 및 WTI 중복 없이 통합, 금·11업종 보조 보존. 수집시각·version·최종 성공시각 미확인인 기존 소스에 허위 값 부여 금지.
- 신규 외부 API/라이브러리 연결·신규 공급자 호출·수집/DB 쓰기 없음. 다음 실제 연결 전에 공식 문서·권리·범위 확인. 기존 정상 읽기 경로만 사용. 참조선 VIX 20/30, 공포탐욕 25/75, 물가 2% 참고, 선행 P/E 10년 평균 정의는 설계 값을 기록; 실제 미확인 수치/관측값은 표시하지 않음. 하이일드 등 접힌 참조선에는 임의 수치 없음.
- 단일 원천 규칙: 매 갱신마다 공통 모델이 두 기존 게시 경로만 한 번 읽으며 차트/핵심/상태/기존 업종이 공유한다. FX는 별도 경로로 복제하지 않고 후속 공통 reader 추출을 검토. DB append-only는 필드 요구만 등록: 실제 저장·이력/보안 검증 미완료.
- 이번 배치에서 08~14, 개인 원장, 저장소 권한, 업무 흐름, 기존 수집기/정기 수집, TEST/main, 실발송 변경 없음.

## 검증 (2026-12-26 KST)
- [기존 회귀 테스트](../tests/market-trends-pilot.test.mjs) 5/5 통과. 새 UI entry로 기존 MARKETS_SECTORS import 위치만 변경한 검증, 기존 세 가지 지표·11개 업종·라우팅 유지. 원본 실제 시장 자료는 사용하지 않음.
- [새 단위 검증](../tests/phase15-market-trends.test.mjs) 9/9 통과. 합성 fixture만 사용, 총 14/14, 실패 0. 47+금 등록, 체크리스트 12, 6기간, 빈 구간·주기 제한, bp 등 단위, 알려진 기준선, 오프라인 금지, 읽기 경로 단일화 및 독립 실패, 페이지 구조.
- `node --check` 새 3개 모듈 통과. [브라우저 fixture](../tests/phase15-browser-fixture.cjs) 준비, 실행 시 시스템 Chromium 바이너리 없음으로 launch 실패. 실제 모바일/데스크톱 렌더링·상호작용은 **미검증**, pass로 계상하지 않음. 신규 라이브러리 설치/외부 데이터 사용 없음.
- 검증 수치는 위 테스트 코드/로컬 실행의 결과이며 시장 관측값 아님. 표시 항목 수는 공식 체크리스트와 등록부 비교 결과.

## 항목별 상태 (2026-12-26 KST)
등록 47/47 (설계 목록 포함), 기존 읽기 연결 4/47 (10년물/WTI/SP500/NDX, 실자료 미검증) + 금 보조 1, 그 외 43/47 등록/원천·권리·저장 또는 FX 공통 연결 대기. 전체 59개 반영 완료 0. 항목별 상태/제약은 아래, 세부 source/cadence/date rule 필드는 등록부 참고.
| ID | 항목 | 배치01 상태 / 잔여 |
|---|---|---|
| on_rrp | ON RRP 잔액 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| srf | 스탠딩 레포(SRF) 사용액 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| sofr | SOFR | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| fed_assets | 연준 총자산 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| fed_treasuries | 연준 국채 보유 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| bank_reserves | 은행 지급준비금 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| tga | 재무부 TGA 잔고 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| fed_target_range | 기준금리 목표범위 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| m2 | 미국 M2 통화량 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| us2y | 미국 국채 2년물 금리 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| us10y | 미국 국채 10년물 금리 | 기존 읽기 연결·합성 검증; 실자료/6개 수용기준 미완료 |
| usdkrw | 원/달러 환율 | FX 공통 경로 연결 대기 |
| wti | WTI 원유 선물 | 기존 읽기 연결·합성 검증; 실자료/6개 수용기준 미완료 |
| btc | 비트코인 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| nasdaq100_futures | CME 나스닥100 선물 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| sp500 | S&P 500 | 기존 읽기 연결·합성 검증; 실자료/6개 수용기준 미완료 |
| dow | 다우존스 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| nasdaq | 나스닥 종합 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| nasdaq100 | 나스닥100 | 기존 읽기 연결·합성 검증; 실자료/6개 수용기준 미완료 |
| sox | 필라델피아 반도체 SOX | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| hy_spread | 하이일드 스프레드 | 기존 권리 확인 결과 자동수집·DB 저장 불가; 별도 허용 근거 필요 |
| cdx_ig | CDX 투자등급 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| cdx_hy | CDX 하이일드 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| vix | VIX | 개인·비상업·오프라인 연구 한정 — 웹 값·차트·수집 제외 |
| cnn_fear_greed | CNN 공포·탐욕 지수 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| fear_greed | 가상자산 공포·탐욕 지수 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| margin_debt | FINRA 신용잔고 | 기존 권리 확인 결과 자동수집·DB 저장 불가; 별도 허용 근거 필요 |
| retail_buying | 개인 매수 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| algo_buying | 알고리즘·CTA 매수 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| pension_buying | 연기금 매수 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| institutional_buying | 기관 매수 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| btc_etf | 비트코인 ETF 자금흐름 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| sp500_forward_pe | S&P 500 선행 P/E | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| nasdaq100_forward_pe | 나스닥100 선행 P/E | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| sox_forward_pe | SOX 선행 P/E | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| sp500_growth_margin | S&P 500 성장률·이익률 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| nasdaq100_growth_margin | 나스닥100 성장률·이익률 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| cpi_headline | CPI 전체 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| cpi_core | 근원 CPI | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| ppi_headline | PPI 최종수요 전체 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| ppi_core | 근원 PPI | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| pce_headline | PCE 물가지수 전체 | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| pce_core | 근원 PCE | 기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지 |
| dram_price | DRAM 가격 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| nand_price | NAND 가격 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| hbm_price | HBM 가격 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| gpu_price | GPU 가격 | 공동 사용 이용조건·수집 범위 및 원천 판본 확인 전 |
| gold | 금 선물 | 기존 읽기 연결·합성 검증; 실자료/6개 수용기준 미완료 |
| market_summary | 전날 주식시장 핵심 요약 | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| fed_briefing | 연준 브리핑 | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| heatmap_spy | SPY 히트맵 | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| heatmap_qqq | QQQ 히트맵 | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| heatmap_dia | DIA 히트맵 | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| heatmap_soxx | SOXX 히트맵 | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| watchlist | 관심종목 (사용자별 분리) | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| update_status | 항목별 갱신 상태·기준일 | 조회 상태/기준일 표시 부분 구현; 수집 성공·실패 로그 및 실자료 확인 미완료 |
| contracts_table | 서버 DRAM·기업용 SSD 계약가격 분기 표 | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| contracts_band | 계약가격 상승률 밴드 그래프 | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| inventory | 재고·수량 불릿과 요약 | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |
| glossary | 반도체 용어 풀이 (14개) | 자리 등록; 원천/저장/그래프/상세 기능 미완료 |

## 보류·다음
- 권리·승인: VIX/VXN 웹 제외; ICE HY/FINRA 자동수집·DB 저장 금지; CDX/심리/수급·컨센서스/반도체/히트맵/뉴스 원천 약관·권리 확인 필요. 권리/범위 미확인·승인 밖 의존 항목은 실제 연결/수집 전 Hansuk 결정 필요; 지금 독립 구현은 계속 가능. 트래커 접힌 상세 참조선/이력 기간, 계약가격 원표·14개 용어 풀이 등 기록에 없는 실제 원천 내용은 임의 생성 금지.
- 다음: 기존 FX 게시 이력의 명확한 재사용 경로, 데이터 타입별 추세 계산 및 계약가격 구조/시각화 자체부터 구현. 기존 승인 미국 지표 저장본 확인 및 항목별 실제 누락/출처 대조는 별도 이어서 진행. 사용자별 관심목록 기존 접근 경계 보존.
- TEST 배포·main 병합·실발송·권한/결제/자격증명 변경 금지 유지. 2.5 피드백 요청하지 않음.

# 배치 02 · 계약가격 자료형/밴드, 판본 계약, 기존 FX 공통 reader
- 기준일: 2026-12-26 KST. 시작 HEAD [4243bc3](https://github.com/whsmac/investlab-test-pages/commit/4243bc3), 위 배치 01 원장과 b576ad7 설계.
- 계약가격 표의 6분기와 두 계열 모델 구현. 설계 기록대로 2026-Q4 서버 DRAM→일반 DRAM, 2026-Q2 기업용 SSD→NAND 전체, 2027 전망 음영 경계, 2027-Q2 DRAM 발표된 범위 없음. 나머지 실제 원문 수치는 미확보·미표시. 입력 시 하한/상한·판본·출처·기준일·추정 구분을 요구, 혼재 판본 거부. 밴드+중앙선+0%선 그래프가 빈 구간/계열 변경/전망 경계를 잇지 않도록 구성. 비지표 `contracts_table`, `contracts_band`는 화면/모델 **부분 구현**. 실제 원문 및 권한·수치·표 보존 검증, 재고/용어 구현은 미완료. 12/26 기준 설계의 분기·계열 라벨은 [확정 상세 설계 6절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md) 근거이며 실제 데이터 수치로 간주하지 않음.
- `src/market/phase15-snapshots.mjs`: append-only 후보 저장 계약(값/단위, 관측일, 수집시각, 출처 URL, 추정 여부, 방법, 버전, 경로). 동일 판본 충돌 차단·정정 별도 version, 가용시간 이전 조회, 온라인 VIX 거부, 단일 승인 경로 매핑 필수, 실패/지연의 마지막 성공 시각 보존. **로컬 순수 함수**이며 Supabase 연결/RLS/스키마/쓰기·정기수집 아님. 실제 운영 저장 완료 판정 불가. unit 미확정/비수치 및 forecast의 세부 자료형은 이후 원천 규격 확인 필요.
- FX: [기존 1단계 포트폴리오 reader](https://github.com/whsmac/investlab-test-pages/blob/2930ace/src/ui/pilot-portfolio-history-ui.mjs)의 두 파일 읽기 및 `mergeRecentFx`를 `src/market/load-published-portfolio-history.mjs`로 이동하고 포트폴리오 호출만 기존과 같은 함수로 치환. 원장 계산·DB/권한·수집기·저장 데이터 변경 없음. USDKRW 화면은 동일 reader를 사용, 원본 H.10 관측을 보존하고 이후 Yahoo KRW=X 보조 관측만 추가, 관측점별 출처 구분. 기존 파일이 지연·읽기 실패하면 미표시/부분 표시. 별도 수집이나 저장본 추가 없음. 기존 게시 범위의 메타데이터/수집시각/실제 이력 부족분은 여전히 확인 미완료.
- 등록 47/47 유지; 기존 읽기 연결 5/47 (US10Y, WTI, SPX, NDX, USDKRW) + 금 보조 1. 다른 42/47은 등록만/보류. 12 비지표는 등록 유지, 업데이트 상태/계약 표/밴드는 부분 동작 구현. 전체 완전 패리티 0/59 유지. 2단계 판정 371/587·핵심 57/73·운영수용 0 불변.
- 필수 검증: [배치 01+02 관련 테스트](../tests/phase15-market-trends.test.mjs), [기존 회귀](../tests/market-trends-pilot.test.mjs), [계약가격·판본](../tests/phase15-contracts-snapshots.test.mjs), [FX 공통 reader](../tests/phase15-fx-reuse.test.mjs) 총 23/23 합성 단위검사 통과, 실패 0 (2026-12-26 KST Node 24.24.0). 계약/판본 6, FX 3 신규 검증. FX 실제 자료/전 계좌 계산 실사용 검증 미실시. 브라우저 fixture를 신규 화면·FX에 맞게 갱신했으나 배치 01의 환경 Chromium 실행 불가로 실행하지 않음; 렌더링 미확인 유지. 신규 API 공식 문서/약관 검토가 필요하도록 수집 경로를 만들지는 않았고 기존 읽기만 사용했다.
- 다음: 원천·기존 승인 수집본 및 보류 권리/필드 대조, 공표 주기별 수치 산식, 브리핑 및 4 히트맵의 입력·출처 구조와 사용자 관심목록. 실자료 적용과 수집은 허용 범위/공식 문서 확인 후만. 실제 원표·재고·용어/세부 참조선 미확인, Hansuk 개입/근거가 필요한 경우 보류 기록; 별도 결정 전 배포/main/실발송·권한 변경 금지.

## 배치 02 후속 원천 대조 · 2026-12-26 KST
기존 기록만 열람; 원시 자료 조회/추가 검증/수집/DB 쓰기 없음.
- M2: [2026-12-25 기존 M2 판본 후보 기록](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/candidate-bundle-20261225-m2-edition-history.md)에서 TEST `research_reference` 개인 H.6 두 문서, 37회 발표/53개월, 629행을 이미 저장·대조한 기록 확인. 기존 동의/단일 소유자/보관판본 선택 경로가 존재한다. 수치는 기록상 2026-12-25 기준으로 이번 세션이 DB를 다시 검증한 것이 아님. M2 별도 수집/저장본 금지. 다음: 실제 기존 개인 읽기 경로와 1.5 공통 모델 연결 범위 대조, 인증 분리 유지. H.6 원본은 공용 웹 정적 파일로 내보내지 않음.
- 미국 2년물: [2026-12-21 보관 기록](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-926-927-treasury-history-private-intake-20261221.md), 기존 2000~2023 명목 역사 + 2026 기준 6242행(명목 전체 만기 행; 2년 관측 행 수 아님), 2024~2025 명목 공백이 기록상 남아 있음. 2년물 필드/정확한 공백 확인 후 재사용, 1단계 10년물 Yahoo 경로와 중복 수집·혼합 금지. 수치 신규 수집·공백 채우기 전 현재 자료 권리/승인 확인.
- [2026-12-21 승인 원장](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/hansuk-approval-1-5-20261221.json), [919차 기록](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-919-hansuk-approval-scope-20261221.md): 기존·미래 저장 허용 범위는 권리 확인된 Hansuk 개인 자료. 공동/회원 운영과 타인 포트폴리오 권한 변경은 승인 아님. 반복 승인 5개도 원천 권리·PIT 우선; ICE/HY 및 FINRA 자동 수집/저장 권리 보류, VIX/VXN 오프라인 한정, CFTC ES/NQ 포지션은 트래커 기관 매수와 다른 지표(대체 금지).
- 그래서 실제 데이터 신규 연결보다 기존 개인 인증/동의 경로 및 수용 범위를 먼저 대조. 공동 사용을 위해 권한 확대가 필요한 항목이나 신규 출처/약관의 권리 미확인 항목은 승인 요청 전 명시 보류. 기존 승인 안에서 가능한 구현은 지속.
- 등록 47/47, 기존 읽기 연결 5/47, 완전 패리티 0/59 수치 불변; 위 두 항목 정확한 기존 저장 기록을 registry에 반영. 새 자료 조회/수집/DB 쓰기/2.5 화면 개발 없음.

# 배치 03 · 전일 종가 요약, 축별 변화, 유형별 산식, ETF 비중 히트맵
- 기준일 2026-12-26 KST. 시작 HEAD [66372bb](https://github.com/whsmac/investlab-test-pages/commit/66372bb0916f958d3576ed80c241821179ec7797), [확정 설계 b576ad7](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md), [패리티 체크리스트](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-25-tracker-parity-checklist-20261225.md).
- 시장 요약: 기존 SPX/NDX 공통 모델에서 두 지수의 최근 실제 관측일과 직전 관측일이 모두 같고 정상인 경우만 상승·하락·혼재 요약. 동일 비교일의 US10Y/WTI/USDKRW/금이 있으면 출처/기준일과 함께 추가. 지연·불일치·부족한 자료 배제. 뉴스/원인 및 휴장일 캘린더 확인을 대체하지 않음. 기존 로더 호출은 추가하지 않음. **부분 구현**.
- 축별 변화 히트맵: 47+금 모든 항목과 6기간 선택을 바로 연동, 선택 시 해당 상세 카드로 이동. 변화 방향(상승/하락/보합/미확인)과 원래 단위·실제 기준일 표시; 이질적 단위의 합산 점수/수익률 금지. 일별 및 주별 잔액의 4/13/52주 절대·% 비교, 관측 공백 제한. 월간 물가지수 레벨의 MoM/YoY/3개월 연율, 월간 연속 표본의 평균/백분위, 원천 구간이 연속하고 단위·정의가 같은 수급 합계/부호 전환 계산은 순수 함수로 구현. 물가·수급·평균 실제 적용은 원천 규격·이력 확보 이후; 현재 UI에 실제 값 없음. 동일 지표 재수집·재검증 없음.
- SPY/QQQ/DIA/SOXX: 별도의 실제 구성비 스냅샷(ETF·기준일·완전성·판본·원출처·사용 허용 입력)을 요구하는 계산 및 SVG 면적 비례 히트맵/구성종목 접근용 목록 구현. 가격은 기존 공통 series 매핑의 같은 관측일 및 같은 비교일만 인정; 가용 종목/총 종목, 비중 기준 커버리지, 상승·하락·보합·미확인 표시; 나머지는 회색, 미배정 비중 별도. 기존 11개 대표 업종 가중치로 대체 금지. 현재 4개 입력 모두 연결하지 않아 UI 보류 상태. 실제 ETF·구성종목 가격, 전체 구성/비중 출처 및 권리, 원천 접근과 종목 분류·세부 표시 검증 미완료. 승인 표시 입력 자체는 권한 시스템이 아님.
- 항목별 진척: market_summary 부분 동작; heatmap_spy/qqq/dia/soxx 계산·렌더링 구조 부분 구현(실데이터 연결 0/4); update_status/contract table/band 기존 부분 구현 유지. fed_briefing, watchlist, inventory, glossary 자료/기능 연결 대기. 47 지표·12 별도 섹션 등록 유지. 기존 읽기 연결 5/47 + 금 보조, 완전 패리티 0/59. 2단계 판정 371/587·핵심 57/73·운영수용 0 불변.
- 검증(2026-12-26 KST Node 24.24.0): [신규 산식·요약·비중 검증](../tests/phase15-analytics.test.mjs) 10/10 통과, 기존 23/23과 합계 33/33 통과, 실패 0. 구체적 확인: 동일 두 관측일, 지연 배제, 단위 차이, 주간 기간, 물가 레벨만 계산, 120개월 연속, 연속 수급, 권리/비중/일자 불충분 거부, 가격 비교 커버리지, 면적 보존. [브라우저 fixture](../tests/phase15-browser-fixture.cjs) 추가 단언만 갱신; Chromium 실바이너리 부재로 렌더링 검증 미완료. 신규 수치·외부 자료 없음; 합성 fixture는 시장 자료가 아님.
- 보류 및 다음: 기존 개인 M2/2년물의 본인 동의·읽기 경계 및 기존 승인 판본을 확인, 개인 관심목록 격리/연준 브리핑/재고·용어 입력 계약과 UI, 출처/권리별 준비·누락 구간 표. 신규 ETF/뉴스/칩 등 자료 약관·권리·승인 전 수집/저장 연결 금지, VIX/VXN 오프라인 한정, ICE/FRED HY 및 FINRA 자동 수집/저장 금지. 실제 DB 쓰기·외부 API/라이브러리 신규 연결·실발송·TEST/main·2.5 화면 변경 없음.

# 배치 04 · 브리핑·재고·용어 원문 판본 및 개인 관심종목 표시 경계
- 기준일 2026-12-26 KST. 시작 HEAD [55329c6](https://github.com/whsmac/investlab-test-pages/commit/55329c6079017175960d8b51e0e5c8313ea8e290). [확정 설계 6~9절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md).
- `src/market/phase15-section-editions.mjs`: 시장/연준 브리핑 원문·기준일/수집시각/출처/추정/방법/판본 및 승인된 공통 경로 확인, 재고 원문 불릿·추정 여부·요약, 정확한 14개 원문 용어·정의. 원문 변경은 다른 판본으로 보존하고 동일 판본 충돌 및 미래 관측/가용시각·무권한 경로 거부. 현재 승인된 실제 원문 미확보라 입력·저장하지 않음. 설계에 있는 재고 비교 예시는 원문 전체와 출처 권리까지 확인되지 않아 실제 값으로 표시하지 않음.
- `src/ui/phase15-editions-ui.mjs`: 원문 불릿·요약, 용어 목록, 연준 브리핑의 원문/판본/출처, 보존 판본 메타데이터 화면. 원문 없으면 명시 보류; 자동 생성 또는 추정 재구성하지 않음. 시장 요약 부분 구현은 배치 03 유지.
- 관심종목: 기존 개인 포트폴리오 저장 후보에 공용 브라우저 키 `investlab_watchlist`가 있으나 현 1단계 개인 문서 read 모듈은 실제 서버/RLS 검증과 관심목록 도메인 매핑을 아직 완료하지 않았다. [기존 개인 읽기 모듈](https://github.com/whsmac/investlab-test-pages/blob/2930ace/src/sync/online-personal-document-read.mjs), [저장 후보 adapter](https://github.com/whsmac/investlab-test-pages/blob/2930ace/src/sync/personal-sync-adapters.mjs) 기준. 기존 공용 키를 열거나 공용 페이지로 내보내지 않고, 검증된 본인 owner ID 일치·동의·서버/RLS 검증·유효 판본이 있는 기존 reader 결과만 투입할 수 있는 순수 목록 표시 모델. 사용자 간 혼합/타인 정보·공용 가격 경로 이외 신규 수집 차단. 관심종목 편집/영속화 및 실제 인증·RLS 연결은 미완료. 검증 플래그는 보안 자체를 보장하지 않으며 실제 기존 서버 정책으로 강제되어야 한다. VIX/VXN 웹 경로를 관심목록에서도 차단.
- 항목별: fed_briefing/inventory/glossary/watchlist 모델·표시 구조 부분 구현, 실제 출처·원문·개인 소유권·저장/복원 검증 모두 미완료. 모든 12 섹션 등록/부분 구현 구조 보유(실데이터 기능에는 차이 존재). 등록 47/47·12/12, 기존 읽기 연결 5/47 + 금 보조, 전체 완전 패리티 0/59 유지. 2단계 판정 371/587·핵심 57/73·운영수용 0 불변.
- 검증(2026-12-26 KST): [텍스트·개인 접근 경계 단위검증](../tests/phase15-section-editions.test.mjs) 7/7, 기존 33/33 포함 총 40/40 통과, 실패 0. 합성 전용 원문·UUID·가격, 실제 사용자·시장 자료 조회 없음. 브라우저 fixture 갱신(환경 Chromium 바이너리 누락으로 실행 미완료). 신규 외부 API/라이브러리·DB 변경·실발송·TEST/main·2.5 화면 변경 없음.
- 다음: 기존 저장본의 실제 단일 owner-scoped reader와 M2/2년물 projection 규격 점검, 기준금리 범위 및 성장률/이익률 전망 구간·기준선 등 유형별 상세 차트 보완. 권리 미확인 데이터 및 공동 열람 확대는 Hansuk 결정 전 연결 보류. 개인 관심목록 기존 실제 도메인/서버 RLS 확인 전 공용 키/읽기·쓰기 금지.

# 배치 05 · 기존 본인 M2 발표본 조회 재사용 및 연준 기존 저장 범위 추가 확인
- 기준일 2026-12-26 KST. 시작 HEAD [50a6fd2](https://github.com/whsmac/investlab-test-pages/commit/50a6fd2bf892ffcf84b9c8c859955294327c24fe).
- [937~939차 기존 연준 자료](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-937-939-fed-observations-20261221.md)와 [기존 snapshot contract](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/src/analysis/phase2-private-source-snapshot.mjs) 교차 확인. 기록상 2026-12-21에 H.4.1 총자산 RESPPMA_N.WW/지준 RESH4R_N.WW/TGA RESPPLLDT_N.WW 수요일 잔액(USD millions) 보관 완료. TGA 주간 정의로 등록 정정(일간 원천과 통합 금지). 세 지표 중복 수집 제외. 12개 연준 계열의 29개 저장 문서·34,782행은 기존 기록의 전체 계수이지 이 세 항목 행 수가 아니며 이번 세션에서 실제 재조회한 값 아님.
- M2: [기존 H.6 보존 계약](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/hansuk-private-source-snapshot-contract-20261221.md), [기존 reader](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/src/ui/phase2-stored-release-server-read.mjs), [기존 Board 발표본 decoder](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/src/analysis/phase2-m2-archive.mjs) 재사용. 기존 decoder 함수 그대로 분리; 공통 모델에 선택적 개인 M2 projection을 연결. 두 기존 보관 키 범위만 SELECT, 본인 owner ID 사전/사후 확인 및 module/revision/key 일치, 비익명 기존 SDK/TEST publishable 연결만 허용. 새 로그인/키/권한/저장/수집 없음. 본인 명시 클릭을 제외한 자동 조회 없음. 연결 해제·탭 이동·기존 인증/연결 상태 변경 시 개인 값 제거. 공용 게시 파일 작성 금지. 이 연결은 현 승인된 Hansuk 개인 연구용 보존본만 대상으로 하고 공동 이용 범위를 확대하지 않는다.
- 마지막 보관 발표일 2026-12-22를 기존 reader의 고정 판본 경계로 유지. 월별 값·실제 기준월·보관 발표일·판본·출처를 표시하며 수집시각·최초 가용시각 미확인 유지. 현재 월 자료를 일간처럼 보이지 않게 'YYYY-MM' 표기. 새 발표 수집/판본 확대는 이 배치 없음. 저장본 M2에 대해 1일/1주 변화 비활성, 1/6개월·1/3년 실제 관측이 있으면 표시. 실제 authenticated TEST 조회·운영 RLS 검증/공동 표시 권한 미완료이므로 M2 개인 읽기 경로 구현 **조건부**; 전체 지표 기존 공용 읽기 연결 5/47 + 금, 개인 보관 읽기 구현 1/47 별도, 실데이터 판정·완전 패리티 0/59. 추가 3개 연준 보관 후보와 2년물은 실제 읽기 연결 대기.
- 외부 공식 문서 확인(2026-12-26): [Supabase changelog](https://supabase.com/changelog.md), [Data API 노출 정책 변경](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically), [getUser](https://supabase.com/docs/reference/javascript/auth-getuser), [SELECT](https://supabase.com/docs/reference/javascript/select), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Board 이용조건](https://www.federalreserve.gov/disclaimer.htm). 기존 SDK pin 2.121.0 및 TEST 연결 설정을 유지. 새 스키마·GRANT/API 노출 조정 없음. 기존 권리·승인 한계를 넓히지 않고 조회 실패 시 안전하게 종료.
- 검증: [M2 합성 조회·판본 검증](../tests/phase15-private-m2.test.mjs) 4/4 및 기존 40/40 합계 44/44 통과, 실패 0 (2026-12-26 KST). 정확한 키 필터·owner 사전/사후 불일치·동의/취소·기존 설정 범위·발표판본·월간 표시/단위 확인. 실제 DB SELECT/쓰기·권한 변경 없음. 브라우저 fixture 추가 업데이트(Chromium 실바이너리 부재로 미실행). 2단계 371/587·핵심 57/73·운영수용 0 불변. TEST 배포·main·2.5 화면·실발송 변경 없음.
- 다음: H.4.1 세 계열 및 재무부 2년물 기존 실제 문서 키와 동일 본인 제한 읽기 규격 확인; 새 수집·재검증 대신 해당 필드만 projection. 새/공동 자료 권리·미확인 경로는 보류, 기존 승인된 저장본이라도 개인 scope 확대 금지. 기준금리 범위/실적 전망 그래프 등 독립 구현 지속.

# 배치 06 · 기존 H.4.1 / 명목 Treasury 2 Yr 본인 제한 조회와 이력 공백 처리
- 기준일 2026-12-26 KST. 시작 HEAD [0d6547f](https://github.com/whsmac/investlab-test-pages/commit/0d6547f1a2456009696f0b5b8a02cc00c9533868). 공식 기존 근거: [937~939차 연준 보관](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-937-939-fed-observations-20261221.md), [926~927차 Treasury 보관](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-926-927-treasury-history-private-intake-20261221.md), [기존 보존 계약](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/hansuk-private-source-snapshot-contract-20261221.md).
- 기존 TEST Supabase의 singleton 본인 연구자료에서 4종 계열의 **메타데이터만 SELECT**했다. 원자료 값/타인 자료/owner ID 출력, 외부 수집, 원자료 재검증, 신규 저장 없음. [기존 판본 연결 목록](../src/market/phase15-private-archive-keys.mjs)은 2026-12-26 확인된 12문서의 키/해시/범위/행수(식별 메타데이터)만 포함. H.4.1 총자산 1문서 1,252행, 지준 2문서 합계 1,252행, TGA 1문서 1,252행(모두 2002-12-18~2026-12-09 수요일 잔액). Treasury nominal 8문서 6,242 **원천 행**(2000-01-03~2023-12-29 및 2026-01-02~12-14); 2 Yr 유효값 개수나 최종 유효값의 날짜가 그와 같다고 단정하지 않음. 실제 값 대조나 2024~2025 공백 채우기 없음.
- [본인 읽기 projection](../src/market/phase15-private-archive.mjs): 해당 키·판본·시리즈·해시·원천 단위/필드 일치만 확인한 후 해당 값 투영. 2 Yr 열 이름 정확히 선택(13/14 만기 필드 차이), null을 0으로 변환하지 않음. 기존 H6 M2와 동일 SDK/TEST 연결/본인 명시 동의 한 번에 5지표, 인증 owner 사전/사후 및 스코프 확인, 실패 항목 독립 처리; 마지막 인증 변경/취소/탭 이동 시 전부 제거. 자동 조회, 공유, 신규 저장 금지. 정기 수집이나 2.5 개발이 아님. 메타데이터 관리자 SELECT는 실제 authenticated 사용자 RLS 화면 검증이 아니므로 조건부 연결로만 계상.
- 2 Yr의 기록 공백(2024~2025 및 명시 결측/7일 초과 미관측)은 점선 추정 없이 선을 분리, 기간 내부 공백이 있으면 변화값 보류. 4/13/52주 잔액 비교도 명시 공백 통과 금지. 표시 단위·실제 관측일과 관측 지연 구분, 마지막 수집/공표/최초 가용시각 미확인 유지(조회 시각을 공표로 사용하지 않음). 기존 1단계 공용 가격·지수·환율의 원자료 재수집/재검증 없음.
- 신규 API 규격 확인 2026-12-26: [Supabase changelog](https://supabase.com/changelog.md), [in 필터](https://supabase.com/docs/reference/javascript/in), [getUser](https://supabase.com/docs/reference/javascript/auth-getuser). 기존 pin/권한/RLS/스키마 유지; 새 SDK 설치·명시적 권한 확대 없음. 데이터 출처 권리/범위는 위 기존 보관 계약을 재사용하고 외부 수치 요청 없음.
- 검증 [기존 archive 합성 검증](../tests/phase15-private-archive.test.mjs) 7/7 + 기존 44/44 = 51/51 통과, 실패 0(2026-12-26 KST). 실제 조회는 식별 메타데이터 SELECT만 수행; 사용자 세션 SELECT/실브라우저 미완료, Chromium 실바이너리 부재 기존 제한. 등록 47/47, 비지표 12/12, 기존 공용 읽기 5/47 + 금, 기존 개인 보관 읽기 구현 5/47(조건부, 실인증 미검증), 완전 패리티 0/59. 2단계 371/587·핵심 57/73·운영수용 0 불변.
- 다음: 범위형 기준금리 상하한·복합형 성장률/이익률의 실제/전망 및 기간 연결 시각화, 보류 자료의 실제 권리 범위·기준선 목록. TEST 배포, main 병합, 08~14, 실발송, 결제·권한/자격증명 변경 없음.

# 배치 07 · 기준금리 목표범위 기존 관측 표본 재사용 및 성장률/이익률 실적·전망 구조
- 기준일 2026-12-26 KST. 시작 HEAD [1ed854b](https://github.com/whsmac/investlab-test-pages/commit/1ed854b8c3dde7433727fbaa52d84f7a6d03fdf7), [확정 설계 4~5절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md).
- 기존 [FOMC 공식 발표 표본 7건](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/fomc-source-samples-20261215.json), 기존 파일과 **동일 경로/동일 blob** `8f4168eabd764e35246371141b9d6b3436e02a38`를 1.5 전용 개발 브랜치에 그대로 연결하여 추가 데이터 복제본을 만들지 않음. 2018-12-19~2023-09-20의 선택 발표일, 해당 상하한·원문 링크·별도 효력일(해당 시)만 재사용. 2026-12-15 기존 표본 검토 기록 기준이며 2026-12-26 현재 정책수준 아님. 기존 [정책 표본 통합 검토](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/stored-policy-window-review-20261215.json) 역시 불완전 범위임. 공식 Board 권리 근거와 기존 기록의 표본을 사용, 신규 외부 시세·FOMC 수치 수집/원문 재검증/DB 변경 없음. 2.5 화면/개발 변경 없음(기존 데이터 파일만 동일 위치 재사용).
- [기존 표본 reader](../src/market/load-existing-fomc-samples.mjs)와 공통 모델 연결. 마지막 확인 목표범위·발표일·실제 효력일·출처·판본·지연 표시; 완전성 미확인으로 정책 불변 구간이나 기간 변화 추정 금지. 1일/1주 비활성. 기존 표본이 불완전하므로 공용 읽기 5/47 + 금은 유지, 별도 공용 **과거 선별 표본 연결 1/47**만 추가, 현재값 실자료 완료 아님. 실제 전체 정책 이력/최신값 부족분은 기존 승인·권리·원천 정확성 확인 후만 보완.
- [구조형 모델](../src/market/phase15-structured.mjs), [상·하한/복합 그래프](../src/ui/phase15-structured-ui.mjs): 범위형 하한·상한 따로 관측/표시(중간값 금지), 승인된 명시 완전성 증거 있을 때만 step/하한·상한 각각 bp 변화. 실적 성장률/이익률 각 %p 변화; 분기 좌표를 비교하여 월말 30/31 차이로 기준분기를 누락하지 않음. 공백 분기 연결 금지. 실적 실선/전망 점선·음영, 서로 다른 목표일과 발표/관측일, 추정 구분, 원천·판본 표시, 전망 전용이면 현재 실적값 미표시. 실제 컨센서스 자료 출처와 정의/권리 미확인으로 2종 모두 구조만 완성, 수집/연결 보류.
- [공통 판본 계약](../src/market/phase15-snapshots.mjs): 실제 관측 asOf와 미래 전망 targetDate 구분, forecast·basis 필수. 같은 발표판에 다른 목표일은 충돌하지 않고 append-only, 동일 관측/목표 판본 변경은 새 버전. 가용시각까지만 본 뒤 최신 한 전망판 선택; 동시 충돌·측정 정의 혼합 금지, 단일 latest 조회로 미래 전망을 현재값으로 선택하지 않음. 실제 저장 없음.
- 검증 [구조형·표본 재사용 검증](../tests/phase15-structured.test.mjs) 6/6, 기존 51/51 포함 총 57/57 통과, 실패 0(2026-12-26 KST). 시나리오: 동일 저장본 경로/판본, 정책 기간 완전성 미확인, 분기말 오프셋, 전망과 실제 분리/동일 판본 다중 목표일/가용시점/정의 충돌, 분기 공백/전망 전용, SVG DOM 구조(실브라우저/레이아웃 아님). Chromium 실바이너리 부재 기존 제한, 브라우저 fixture만 갱신. 1.5 등록 47/47·12/12, 기존 공용 읽기 5 + 과거 표본 1/47, 기존 개인 읽기 5/47 조건부, 완전 패리티 0/59. 2단계 371/587·핵심 57/73·운영수용 0 그대로.
- 다음: 승인·원천별 수치가 들어올 때 동적 기준선/구간 라벨/해석·수급·물가 상세 연결, 실제 미충족 자료의 권리/범위 구분. TEST/main·실발송·결제/권한·자격증명 변경 금지 유지.

# 배치 08 · 물가·수급·동적 참조선 공통 표시 계산 및 현행 패리티 대장
- 기준일 2026-12-26 KST. 시작 HEAD [383273c](https://github.com/whsmac/investlab-test-pages/commit/383273c10776d0bb9901d201b2066ebf00a3f422), [확정 설계 4~5절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md).
- [표시 projection](../src/market/phase15-presentation.mjs)을 전 항목 공통 렌더링(핵심/개별/변화 히트맵/갱신 상태)에 연결. 물가 6종은 원천의 명시적 월별 지수 레벨에서 동일 기준월 전년비(차트), 전월비, 3개월 연율만 계산. 원천 전년비 수치는 그대로 표시(재변환 금지); basis 미확인 또는 최신 기준월 비교 불가 시 값/그래프 보류. 2%선은 확인된 전년비와만 비교, 레벨과 비교하지 않음. 원천 저장본/별도 데이터 저장 변경 없음.
- 공포탐욕 두 지표는 기록된 25/75선과 상대 위치만 표시, 다른 구간 이름 창작 금지. 승인된 실제 표본 expectedDates 및 최신 관측·완전성과 일치할 때만 백분위 계산. 선행 P/E 3종은 승인된 월별 120개월 연속 샘플에서만 실제 10년 평균 값과 기준일/비교 위치, 동적 선 표시. 수급 5종은 실제 단위/순매수 정의/선택 기간 연속·비중복 원천 구간 확인 후 누적·부호 전환, 추정 표기. 모두 원천 미확보 상태라 현재 값 없음. 승인 플래그는 자료 계층 자격 조건이며 실제 서버 권한 증명은 아님. VIX/VXN는 잘못 들어온 온라인 값·메타데이터도 렌더링에서 차단.
- 판정 증거: [표시 계산 및 대장 검증](../tests/phase15-presentation.test.mjs) 7/7, 기존 57/57 포함 64/64 통과, 실패 0(2026-12-26 KST). 레벨과 전년비 혼동 방지, 최신 결측 유지, 120개월 월 좌표, 표본 완전성, 정확한 disjoint 수급, 오프라인 한정, 59개 대장 중복/누락 없음. 브라우저·실원천 렌더링 미검증.
- [현행 59개 항목 패리티 진행 대장](./phase15-parity-progress-20261226.md) 작성: 원천 연결/개별 병목과 완전 패리티 분리(설계 확정본 및 공식 체크리스트를 대체하지 않음). 47/47 등록, 12/12 화면 항목 등록, 기존 공용 읽기 5 + 과거 선별 표본 1/47, 본인 보관 읽기 5/47 조건부, 나머지 36/47 원천 연결 대기. 완전 패리티 0/59. 2단계 371/587·핵심 57/73·운영수용 0 그대로 유지.
- 다음: 수집 승인 범위/권리를 실제 근거와 대조해 허용된 공용/개인 경로의 누락 필드·기간만 보완, 참조선의 실제 트래커 기준과 변경 이력 설정 확인. 기존 인증/원천 획득 범위가 없는 항목은 Hansuk 결정 전 보류(권한/결제/새 수집/DB 쓰기 없음). 기존 1단계 원자료 재수집·재검증, 2.5 화면 개발, TEST 배포/main 병합·실발송 없음.

# 배치 09 · 공식 원천 검토와 신규 수집 승인 게이트 (문서)
- 기준일 2026-12-26 KST, 시작 HEAD [dff1268](https://github.com/whsmac/investlab-test-pages/commit/dff1268c3c7b4c02136d9d5a8c3ee760c949d59d). [원천·수집 승인 경계](./phase15-source-approval-gates-20261226.md) 추가. Board H.4.1/FOMC, Treasury, BLS, New York Fed, BEA의 공식 자료 정의/API/조건을 확인; H.4.1 DDP 변경 공지, CMT 정의, BLS 이용조건, NY Fed SOFR 고지/면책 및 API 필드 문서 확인 제한, BEA 등록 UserID 조건 기록. 실제 관측값 신규 수집/저장 없음.
- 기존 승인 원장을 기준으로 1회 누락 보강 **10개 지표** 요청 후보 분리(H.4.1 네 종·기준금리 범위·2년물·CPI/PPI 네 종), 개인 범위만. M2는 기존 승인 이용; 새로운 반복 수집 확대·공동 사용 승인 요청 아님. NY Fed 3종/BEA 2종 및 권리 제한·민간 자료 별도 보류. 권리 불명확하면 동의만으로 수집 허용 아님.
- 판정/검증: 문서만 추가하여 배치 08의 64/64 단위 검증 증거 유지(재실행하지 않음), 실제 브라우저/본인 인증 검증 미완료. 기존 등록 47/47+12/12, 공용 읽기 5/47(+금), 과거 표본 1/47, 개인 조건부 읽기 5/47, 실제 원천 미연결 36/47, 완전 패리티 0/59. 2단계 371/587·핵심 57/73·운영수용 0 유지.
- 다음: 기존 승인 범위 M2 등만 계속; 요청 A 승인 후 적법한 원천의 결측만 보강. 2.5 화면, TEST/main·실발송·결제·자격증명·권한 변경 없음.

# 배치 10 · 신규 10개 수집 보류 명시 및 전체 항목 갱신 상태
- 기준일 2026-12-27 KST. 시작 HEAD [2e9d2d2](https://github.com/whsmac/investlab-test-pages/commit/2e9d2d28f64ffba75f37dda6c911c2d94c1bd960). Hansuk 추가 지시: 공식 10개 신규 수집은 결정 대기·보류. 기존 저장 재사용 및 기존 승인된 Supabase/미국 5종 반복 조건 유지. [승인 경계 기록](./phase15-source-approval-gates-20261226.md)과 [항목별 대장](./phase15-parity-progress-20261226.md) 갱신.
- [수집 보류 정책](../src/market/phase15-collection-policy.mjs): 정확한 10개 ID의 정책, 신규 수집용 거부 guard(향후 collector 통합 시 필수, 현행 collector 신규 연결 없음). 다른 항목에 수집 권한을 부여하지 않음. registry·카드·갱신상태에 Hansuk 결정 대기 명시. FOMC 기존 표본 및 개인 보관 자료 읽기는 차단하지 않으며 별도 표시.
- [갱신 상태 projection](../src/market/phase15-update-ledger.mjs): 전체 60행(트래커 47+보조 금+12 별도 화면), 최신 기준일·수집시각·판본·읽기 상태와 수집 성공/실패/지연·마지막 성공 상태 분리. 기존 게시자료 조회 성공을 실제 수집 성공으로 간주하지 않음. 승인된 단일 경로/knownAt 이내 이벤트만 적용, 충돌이면 보류. 시장 요약은 기존 공통 종가 관측일만 사용, 실제 미연결 섹션은 보류/부분 구현. 실로그 입력 없음, UI에서 기록 미확인 표시. DB 쓰기/수집이 아니라 조회측 모델.
- 검증 [5 신규 테스트](../tests/phase15-update-ledger.test.mjs), 기존 64 포함 총 69/69 통과, 실패 0(2026-12-27 KST Node 24.24.0, 합성 단위). 60행 정확성, 10개 격리, 최근 실패/지연에 마지막 성공 유지, 미래/다른 경로 차단, 동시 충돌, 오프라인 VIX 상태 확인. 브라우저 fixture 갱신; /usr/bin/chromium wrapper는 있으나 실제 /usr/lib/chromium/chromium 부재로 실브라우저 아직 미검증. 외부 수집/DB 쓰기/2.5 변경/배포 없음.
- 등록 47/47+12/12; 공용 5/47(+금), 선별 표본 1/47, 개인 조건부 5/47, 실제 원천 미연결 36/47, 완전 패리티 0/59. 2단계 371/587·핵심 57/73·운영수용 0 유지. 다음: 참조선·구간 정의의 버전 설정과 변경이력, 기간/상세 UX, 원천 중복 없는 기존 저장 자료 이용 범위.

# 배치 11 · 확정 참조선 설정과 변경 판본 표시
- 기준일 2026-12-27 KST. 시작 HEAD [686282f](https://github.com/whsmac/investlab-test-pages/commit/686282ff05c18e86c56646706c2de22b8d20115e), [설계 5절 b576ad7](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md). [참조선 설정](../src/market/phase15-reference-settings.mjs)에서 확정 12개 지표의 기준을 단일 불변 설정 판본으로 이동. 초기 판본/기록일/출처/단위/비교 정의/범위·고정/동적 구분 보존. VIX는 오프라인 연구 기준선만, 관측값 금지. 공포탐욕 25/75 및 확정 구간 이름; 2%는 설계상 참고선으로 원천 전년비와만 비교. 선행 P/E 10년 평균은 계산 방법만 설정(실제 120개월 표본 미확보). 미확정 HY/CDX/FINRA의 참조선·구간 값 창작하지 않음.
- 설정 변경 append-only 계약: 동일 버전 일치만 멱등, 동일일/역행/정의 충돌 거부, as-of 기록일 선택, 기존 판본 불변. 조회 화면에 확정 설정·변경이력 및 설계 근거 추가. 원천 데이터가 임의 참조선을 주입해도 표시 설정에 반영하지 않음. 이후 변경은 검토된 공식 GitHub 설정판만 가능하며, 테스트용 변경을 실제 설정에 설치하지 않음. 실제 데이터베이스 설정 저장/관리자 편집 UI는 미실행; 현재 최초 설정판만 존재.
- 검증 [참조선 테스트](../tests/phase15-reference-settings.test.mjs) 4건 추가, 관련 전체 73/73 통과, 실패 0(2026-12-27 KST). 최초 확정 값/동적 산식, 버전 선택·이전 유지·동일판 충돌, 근거·단위·오프라인 범위 검증, 데이터 주입 차단. 실제 값/트래커 기준선 완전 비교·브라우저 검증 미완료. 10개 공식 신규 수집 보류 유지, 외부 데이터 신규 수집·DB 쓰기 없음.
- 판정: 47+12 등록; 공용 5(+금), 과거 일부 1, 본인 조건부 5, 실제 원천 미연결 36, 완전 패리티 0/59. 2단계 371/587·핵심 57/73·운영수용 0 유지. 다음: 기간 변경 시 카드 열림 상태·모바일/키보드 시계열 상세 보완, 자료형에 따른 기간 지원 및 실제 관측일·출처 표시. 

# 배치 12 · 기간 선택·상세 카드와 실제 관측점 검토 UX
- 기준일 2026-12-27 KST. 시작 HEAD [1f7d9c3](https://github.com/whsmac/investlab-test-pages/commit/1f7d9c3e1d831f737161c49d6328f83ce14fa63b). [scalar 차트 렌더러](../src/ui/phase15-scalar-chart.mjs) 분리, 기존 차트 좌표/기준선/실관측 공백 세그먼트 유지. 상세에 좌우 방향키·Home/End·터치·포인터로 같은 실제 관측점을 선택, 선택점 표시, 해당 원천 링크/발표일·판본·추정·비교월(있는 경우만). 가격 원단위와 지수화 수치를 구분하며 FX의 H.10 원점과 Yahoo 보조점이 같은 출처로 보이지 않도록 각각 기존 파일 링크 연결. 미확인 출처 링크 생성 금지. 요약 스파크라인은 별도 포커스·숨은 이벤트 제거.
- 기간 변경/refresh 시 펼쳐진 지표 상세와 중첩 참조선 설정 이력 상태 유지, 핵심 카드 링크를 해당 지표로 직접 이동, 일간 이외 지표의 주기상 지원 기간 표시. 실제 모바일 피드백을 받은 것은 아니며 확정 설계 내 UX 보완. 
- [합성 차트 테스트](../tests/phase15-scalar-chart.test.mjs) 4건 추가, 총 77/77 통과, 실패 0(2026-12-27 KST). DOM 이벤트/키보드·포인터 일치와 선택점별 출처, 공백 비연결, 키보드 비대상 sparkline 및 유효 좌표 확인. 브라우저 fixture에서 3년→1일 열린 상세 유지·키보드 확인 시나리오 추가, 환경 실행 바이너리 부재로 실제 브라우저 검증은 미완료.
- 완전 패리티 0/59, 연결 현황 기존 배치와 동일. 공식 10개 신규 수집 보류, 기존 데이터 원본·DB 쓰기·2.5 화면·TEST/main·실발송 변경 없음. 다음: ETF별 과거 breadth, 섹터 수익률의 원천 자료 판본/coverage 구조 개선(합성 검증만), 승인된 실제 경로 확인.

# 배치 13 · ETF 과거 구성판본 breadth·기존 업종 ETF 기간 비교
- 기준일 2026-12-27 KST. 시작 HEAD [f3e43a9](https://github.com/whsmac/investlab-test-pages/commit/f3e43a99fc46d72887955fa3033cc6f7ad1257fd). [ETF 구성판본 모델](../src/market/phase15-etf-history.mjs)에서 SPY/QQQ/DIA/SOXX 각각 승인 경로·구성 기준일·가용시각·원천/판본/방법/추정여부 보존, 동일판 충돌·다른 경로·미래 판본 거부. 같은 날 구성에 해당 ETF 직전 종가 날짜와 정확히 일치한 각 종목 종가를 비교. 구성비 미보존일은 공백, 가격 미확인 또는 잔여 주식 구성 불명확 시 상승 종목 비율 미표시. 현재 구성으로 과거 소급 계산 금지. 과거 자료 조회 시 하루마다 전체 이력 복사하지 않고 티커별 일자 인덱스로 접근. VIX/VXN 웹 값은 ETF 구성 경로도 제외.
- [heatmap UI](../src/ui/phase15-overview-ui.mjs) 각 4개 뷰에 관측일별 breadth(0~100% 개별 점, 빈 구간 비연결) 및 구성판본·가격 커버리지 상세 추가. 현재 실제 원천/구성판본 없음. 향후 승인된 기존 공통 자료 계층의 envelope만 입력 가능하며 별도 로더·신규 수집·actual holdings 저장 없음. 가용시각 기준 회고 조회이지 과거 당시 실시간 사용 가능 자료 판정이 아님.
- [기존 11개 업종 ETF 비교](../src/market/phase15-sector-returns.mjs): 기존 S&P 500 종가와 동일한 시작/끝 실제 관측일인 대표 ETF에 한해 선택 기간 종가 등락률 나란히 막대. 날짜 불일치/지연/이력 부족은 미확인, 임의 제로 금지. 기존 11개 업종 히트맵도 유지; 대표 ETF의 배당·분할 미조정 종가 변화이지 업종지수/총수익률 아니며 새 자료 수집하지 않음.
- 검증 [ETF 판본·breadth 5건](../tests/phase15-etf-history.test.mjs), [업종 비교 1건](../tests/phase15-sector-returns.test.mjs), 누적 83/83 통과, 실패 0(2026-12-27 KST), 합성 테스트/DOM 구조 확인. 실제 자료·브라우저 레이아웃·공동 이용권·나란히 비교 여전히 미완료. 10개 신규 수집 결정 대기 유지, 신규 외부 수집/DB 쓰기/2.5 화면/TEST/main/실발송/결제·자격증명·권한 변경 없음.
- 등록 47/47+12/12, 공용 5/47(+금), 과거 표본 1/47, 조건부 본인 5/47, 원천 미연결 36/47, 패리티 0/59. 2단계 371/587·핵심 57/73·운영수용 0 유지. 다음: 기존 승인된 개인 자료의 실제 저장 경로 확인, 텍스트·관심목록·계약가격 판본 계약 보완, 합성 통합 UI 검증(실브라우저 환경 제약 별도).

# 배치 14 · 전체 화면 합성 통합검증 및 계약가격 원문 판본 보존
- 기준일 2026-12-27 KST. 시작 HEAD [8b3b924](https://github.com/whsmac/investlab-test-pages/commit/8b3b924416eecbb60e6561ad0c1cf4dd2e5cb58e). [계약가격 원본 판본](../src/market/phase15-contract-editions.mjs): 하나의 승인 저장 경로·원본 표 텍스트·기준일·수집시각·출처/버전/방법/추정여부 필수, 각 셀 원발표 출처/판본 분리. 같은 판본 충돌 거부, 가용시각 이후 자료 제외, 하나의 최신 알려진 원본 표만 선택하며 과거 다른 버전의 값을 공백에 추가하지 않음. 전망 셀 추정 표시, 분기·계열 변경·설계상 미발표 범위 유지.
- [표/밴드 렌더러](../src/ui/phase15-contracts-ui.mjs) 원본 텍스트와 보존판본 이력 선택 표시용 구조. 기존 UI에서 승인된 canonical 입력이 없으므로 실제 수치/원문 미표시, 수집·DB 적재 없음. 원문 브리핑·재고·용어도 승인된 기존 공통 계층 입력에만 반응하도록 wiring 구조 보완; 활성 자료 경로/새 외부 수집 추가 없음.
- [전체 페이지 합성 DOM 통합검증](../tests/phase15-application-integration.test.mjs) 실제 1.5 UI 모듈 초기화·fixture 기존 읽기 정확히 5경로 각각 1회·48 지표/11 별도 슬롯/60 상태 행·10개 보류·6기간 선택 및 열린 상세 유지·차트 키보드·기존 11 업종·FOMC 선별 표본·가격 표 빈칸·인증 없음 fail closed와 외부 요청 없음 확인. 합성 DOM은 실제 레이아웃/시각/브라우저 동작 및 로그인/RLS를 대체하지 않음. [계약 판본 테스트](../tests/phase15-contract-editions.test.mjs) 2건 포함 누적 총 86/86 통과, 실패 0(2026-12-27 KST Node 24.24.0). 
- 47+12 등록·연결 현황 불변, 완전 패리티 0/59. 2단계 371/587·핵심 57/73·운영수용 0 유지. 공식 10개 새 수집 승인 결정 대기 유지. 실제 신규 외부 수집/DB 쓰기·2.5 화면·TEST/main·실발송/권한·자격증명·결제 변경 없음.
- 다음: 기존 승인 경로의 실제 자료 누락 및 수집영역과 중복 없는 연계 가능성, 관심목록 실제 소유권/쓰기 경계 및 트래커의 미확정 상세 참조선/반도체 원표/브리핑 출처. 승인 범위 밖은 보류 유지. 실브라우저 실행 환경이 확보될 때 fixture 및 사용자 인증/RLS 검증만 별도로 진행.

# 배치 15 · 관심종목 사용자 경계 확인 및 인증된 현재 탭 임시 편집
- 기준일 2026-12-27 KST. 시작 HEAD [630b619](https://github.com/whsmac/investlab-test-pages/commit/630b6199a8246a96aefaa21be8312a1b559c37af), 기존 기록 [개인 자료 저장 계약](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/hansuk-private-source-snapshot-contract-20261221.md). Supabase 기존 TEST 프로젝트 1회 SELECT **스키마 메타데이터만**(pg_class/pg_constraint/pg_policies, 개인 row/payload/owner ID/자격증명 조회 없음). 관심목록·문서·preference 이름 목록에서 기존 문서 테이블 3개(phase2 documents, pilot ledger documents, strategy tracker documents), 관심종목 전용 테이블 확인되지 않음. phase2 documents module CHECK 목록 9종에 관심종목 전용 module 없음. RLS/FORCE RLS true, authenticated 문서 SELECT/INSERT/UPDATE 정책에 owner/pilot owner predicate 참조 존재; 실제 세션 검증 및 정책 의미 전체 검증 아님. market_overview/research_reference 또는 기존 원장·전략 문서에 임의 저장하거나 권한/스키마 변경 금지. 기존 2단계 [institution-watchlist](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/src/analysis/institution-watchlist.mjs)는 기관 출처·모니터링 목록으로 주식 관심종목과 다름. 이관/복제하지 않음.
- 공식 문서 확인 2026-12-27 [Supabase changelog](https://supabase.com/changelog.md), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [auth.getUser](https://supabase.com/docs/reference/javascript/auth-getuser). 기존 TEST 인증 client 재사용, SDK·권한·계정·자격증명 변경 없음. [watchlist draft](../src/market/phase15-watchlist-draft.mjs), [UI](../src/ui/phase15-watchlist-draft-ui.mjs): 명시 클릭 후 기존 서버 본인 인증, 추가/제거/순서 변경은 계정 재확인 뒤 현재 탭 메모리만. 인증/계정 변경·탭 이탈·취소 시 제거, 비동기 취소 후 늦은 응답으로 목록 복구 금지, owner ID는 UI에 노출하지 않음. draft 가격은 기존 공용 종가 중 확보분만 활용, 미확인 가격은 공백, VIX/VXN 제외. 사용 편의를 위한 임시 최대 50개(기존 설계에 영구 목록 제한 없음). 저장 완료/실제 기존 목록/서버 소유권·RLS 검증이라고 오인하지 않도록 라벨 구분. 서버/로컬 저장·전송·실제 계정 접속 없음(개발 도중 metadata SELECT만); 향후 영구 저장 경로 선정·변경 필요 시 별도 Hansuk 결정.
- 검증 [5 신규 단위/DOM 테스트](../tests/phase15-watchlist-draft.test.mjs), 기존 전체 합성 페이지에 무인증 관심목록 fail-closed 검증 추가, 총 91/91 통과 실패 0(2026-12-27 KST Node 24.24.0). 테스트의 인증·소유권은 합성; 실브라우저 및 실제 사용자 RLS/저장·복원 미검증. 47+12 등록, 공용 5(+금)·선별 1·개인 조건부 5·미연결 36·완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지.
- 공식 10개 새 수집 보류, 기존 5개 지표 반복수집/개인 Supabase 범위 그대로, 신규 외부 수치 수집/DB 쓰기/2.5 화면/TEST/main/실발송/결제·계정·권한 변경 없음. 다른 자료 연결/검증 계속.

# 배치 16 · 기존 M2 보관 발표본의 원판·수정 이력 조회
- 기준일 2026-12-27 KST. 시작 HEAD [068f4e0](https://github.com/whsmac/investlab-test-pages/commit/068f4e09608cd2354ff8cdae8128e51c12973230). 2단계 [실제 저장 기록](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/candidate-bundle-20261225-m2-edition-history.md)(2026-12-25 기준 37개 발표일, 53개 관측월, 629개 발표별 관측행; 기존 기록 수치이며 이번 실제 행 재조회/재검증 아님), [기존 읽기 계약](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/src/ui/phase2-stored-release-server-read.mjs), [기존 발표본 투영](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/src/analysis/phase2-stored-release-display.mjs) 이용. 
- [판본 이력 모델](../src/market/phase15-m2-edition-history.mjs)과 [상세 UI](../src/ui/phase15-m2-history-ui.mjs): 기본 종가 카드와 분리된 본인 보관 H.6 발표일별 월 관측값/직전 보관값 및 발표일/수정·동일·보관 이력 첫 등장 표시. 관측월 선택, 과거 발표일 선택 시 이후 보관값 및 관측월 배제, 오래된 관측월의 첫 저장 이력 유지, 각 공식 보관 발표 링크 표시. 최초 공개/입수 시각 및 과거 시점 사용 가능성을 추정하지 않으며 기존 개인·공유/모델 금지 범위 유지.
- [수신 기록 계획](../src/market/phase15-m2-receipts.mjs)과 기존 [본인 M2 reader](../src/market/phase15-private-m2.mjs): 현재 실제 조회 키/단일 기록 가족 두 개 원형 유지. 향후 이미 승인된 수집 작업에서 새 저장판과 대조 기록이 확인될 때 정확한 키/날짜/GitHub 고정 커밋 근거를 별도 설정판에 추가하는 구조. 현재 추가판 설정은 비어 있음; 실제 신규 자료 키를 추정하거나 광범위 조회/수집/저장하지 않음. 미래 발표일/중복·역행/키 불일치/원천 판 계약과 다른 판본 형식 거부. 같은 발표일의 복수 정정판 계약은 기존 검증 규격상 미지원, 실제 정정 기록 확인 시에만 확장. 
- [신규 판본·UI 검증](../tests/phase15-m2-edition-history.test.mjs) 3건 및 [추가 저장 식별자 합성 검증](../tests/phase15-private-m2.test.mjs) 1건, 기존 회귀 포함 95/95 통과 실패 0(2026-12-27 KST Node 24.24.0). 테스트의 미래 판본/키는 합성 fixture이고 실제 저장/승인이 아님. 실제 사용자 인증/RLS/브라우저 미확인, 추가 판본 실증 미완료. 47+12 등록, 공용 5(+금)·선별 1·개인 조건부 5·미연결 36·완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지.
- 공식 10개 신규 수집 Hansuk 결정 대기 유지. 기존 5종 반복수집/개인 Supabase 범위 변경 없음. 실제 신규 관측값 수집·DB 쓰기·2.5 화면·TEST/main·실발송·권한/자격증명/결제 변경 없음. 다음: 자료 상태 대장 및 미확인 데이터의 안전한 표시, 실제 구성/원문 연결은 권리·저장 경계에 맞춰 별도 진행.

# 배치 17 · 갱신 상태 대장의 주기·판본·오류 코드 정확성
- 기준일 2026-12-27 KST. 시작 HEAD [ca28a75](https://github.com/whsmac/investlab-test-pages/commit/ca28a7506dc6dd1499d91183f7e29ff980d940ae). [상태 대장](../src/market/phase15-update-ledger.mjs)에서 M2와 같은 실제 월 관측 기준일(YYYY-MM)을 누락하지 않도록 날짜 정밀도 분리, 보관 발표일은 별도 표시, 잘못된 월/미래 발표일 거부. 수집시각 미확인은 종전대로 빈칸.
- [원문 UI](../src/ui/phase15-editions-ui.mjs)에서 승인된 기존 입력의 시장 요약 원문도 종가 산출 요약과 구분된 위치에 표시하도록 연결; 기존 입력이 없어 실제 원문 미확보. 시장 요약·연준 브리핑·재고·용어와 ETF 히트맵 4개, 계약가격 표/밴드의 **동일한 화면 선택 판본** 상태·기준일·판본·수집시각을 대장에 표시하도록 투영(이중 로더 또는 중복 검증 경로 없음). 판본에 자료가 있어도 부분 구현/보존 자료 조회 상태만, 트래커 패리티/최신성·실제 수집 성공 단정 금지. 관심목록 임시편집은 서버 저장판으로 표시하지 않음. 원표가 계약가격 두 뷰에 동일 판본으로 표시. 아카이브 입력 없는 상황/미래 보관판에는 기존 보류/부분 상태 유지.
- [수집 이벤트 계약](../src/market/phase15-snapshots.mjs): 성공/실패/지연 및 마지막 성공은 명시한 단일 경로의 실제 상태 이벤트에서만 추출, 별도 섹션도 같은 도메인 규칙. 실패/지연은 허용 상태 코드(HTTP 4xx/5xx 및 정의 코드)만 보존/표시하며 미등록 코드는 UNKNOWN으로 축약, 원시 응답/오류/자격증명 문자열 반영 방지. 기존 로그에도 안전한 표시 적용; VIX/VXN 수집 이벤트 새 기록 거부. DB·수집기 적용 아님.
- 검증 [상태 대장 3건](../tests/phase15-update-ledger.test.mjs), [ETF 대장 연계 1건](../tests/phase15-etf-history.test.mjs), 관련 기존 회귀 포함 총 99/99 통과 실패 0(2026-12-27 KST Node 24.24.0). 검증 데이터는 합성. 실제 원천·브라우저/RLS 미확인, 47+12 등록, 공용 5(+금)·선별 1·개인 조건부 5·미연결 36·완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지. 
- 공식 10개 신규 수집 Hansuk 결정 대기 유지, 기존 5종 반복수집·Supabase 범위 변경 없음. 신규 실제 관측값 수집/DB 쓰기/2.5 화면/TEST/main/실발송/권한·자격증명·결제 변경 없음. 다음: 월간 M2 및 유동성 변화의 관측 주기별 정확한 비교, 자료 권리/경로가 확인되기 전 별도 수집/공동 공개 금지. 실제 수용 판정은 트래커와 나란히 비교 후.

# 배치 18 · 월간 잔액의 주기 일치 비교 및 현 시점 잔여 판단
- 기준일 2026-12-27 KST. 시작 HEAD [c636103](https://github.com/whsmac/investlab-test-pages/commit/c63610309fada0278dd747bd09b7922b8ff62558). [잔액 변화 산식](../src/market/phase15-analytics.mjs), [상세 카드](../src/ui/phase15-market-trends.mjs). 설계의 일간/주간 4·13·52주 비교는 유지. [기존 H.6 월간 저장 계약](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/candidate-bundle-20261225-m2-edition-history.md)에 맞춰 월간 M2는 주간 수치 산출 불가를 명시, 실제 연속 관측월에 한해 1·3·12개월 금액과 % 변화의 **보조 비교** 추가(기존 6기간 선택 그대로). 이 추가 보조 비교 기간은 개발 판단이며 주간 트래커 산식·원자료로 대체하지 않음. 정확한 기준월·연속성·중복 제거 조건, 0 이하 분모의 비율 미표시. 데이터 보간/새 수집·저장 없음.
- [신규 검증](../tests/phase15-analytics.test.mjs) 1건: 월간 금액·비율/실제 기준월, 주간 미지원, 누락·중복·명시 공백·0 분모. 기존 포함 관련 100/100 통과, 실패 0(2026-12-27 KST Node 24.24.0). 통합 테스트의 실제 브라우저/실제 인증·RLS는 미실시. 
- 1.5: 47/47 지표+12/12 별도 화면 등록, 금 보조 1; 공용 5/47(+금)·선별 표본 1/47·개인 조건부 5/47·실원천 미연결 36/47, 완전 수용 0/59. 이 수치는 [항목별 대장](./phase15-parity-progress-20261226.md) 2026-12-27 기준, 실제 패리티 완료 수치가 아님. 2단계 371/587, 핵심 57/73, 운영수용 0 그대로.
- 보류: [기존 10개 수집 결정](./phase15-source-approval-gates-20261226.md)은 Hansuk 결정 대기, 다시 요청하지 않음. NY Fed/BEA·민간 및 트래커 실제 원문/권리, ETF 구성 자료, 관심종목 영구 저장의 기존 전용 테이블·module 미확인 등은 승인·권리·저장 경로 확인 전 보류. Cboe 오프라인 한정 및 ICE/FINRA 제약 유지. 향후 기존 승인된 저장 판본이 실제 새로 확인됐을 때 정확한 경로·기준일로 연결, 동일 데이터 재수집/재검증 금지. 실제 화면/본인 로그인·RLS/패리티 실증에는 별도 실행 환경과 자료/권리 확인 필요. 
- 다음: 동일 브랜치에서 승인된 기존 자료와 비수집 기능·검증을 유지. 실제 자료 확보·개인 영구 경로 및 공동 사용 결정·운영 실증에 한해 Hansuk 경계. 2.5 화면·TEST/main·실발송/권한/자격증명/결제 변경 없음.

# 배치 19 · 월간·주간 전역 기간의 실제 날짜 일치 및 공백 차단
- 기준일 2026-12-27 KST. 시작 HEAD [f43dbc5](https://github.com/whsmac/investlab-test-pages/commit/f43dbc5827f9fd23e1c0875886c843d375a355d9); [확정 설계 4절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md). [전역 기간 모델](../src/market/phase15-model.mjs): 월간 1개월/6개월/1년/3년에서 임의 40일 허용 이전 이웃월 대신 정확한 달력 기준월(월말 일자 차이는 허용); 같은 월 중복판 미선택 거부, 연속월 누락에 변화량 보류, 그래프 관측점 사이에 공백 표시. 기존 자료는 변경/재검증하지 않고 표시 좌표만 판정. 주간 1주 비교는 정확히 7일(기존 H.4.1 수요일 기준), 10일 초과 간격은 관측 공백으로 표시; 다른 주간 원천의 휴일 예외는 해당 원천 실제 정의 확인 후 적용. 일간 거래일·기존 종가 비교 방식 그대로.
- [잔액 보조 비교](../src/market/phase15-analytics.mjs): 주간 4/13/52주 기준이 실제 정확한 주간 관측일이며 기간 내부 관측 공백 없음일 때만 금액/비율. 일간 잔액은 기존 달력 근접일·실제 기준일 표시 규칙 유지. 설계상의 주간 표시를 월간 M2에 대입하지 않음.
- 검증: [기간 모델 신규 2건](../tests/phase15-market-trends.test.mjs), [주간 잔액 기존 fixture](../tests/phase15-analytics.test.mjs)를 연속 53주 합성 관측으로 교체하고 누락일 거부 추가. 이전 sparse fixture는 내부 누락에도 계산하도록 되어 있어 의도적으로 수정. 관련 전체 회귀 **102/102 통과**, 실패 0 (2026-12-27 KST, Node 24.24.0). 시장 실제 데이터/추가 조회/재수집 없음.
- 등록 47+12, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36, 완전 패리티 0/59. 2단계 371/587, 핵심 57/73, 운영수용 0 유지. 10개 수집 Hansuk 결정 대기/기존 미국 5종 반복·개인 Supabase 범위 유지, DB/2.5/TEST/main/발송/권한/자격증명/결제 변경 없음. 다음: 수급 기간 누적과 다른 유형의 변화 비교 명확 분리 및 현재 원천 판본 표시 일관성.

# 배치 20 · 수급 관측 구간·누적 방향과 가격 등락 분리
- 기준일 2026-12-27 KST, 시작 HEAD [f85de98](https://github.com/whsmac/investlab-test-pages/commit/f85de981e602e535a583b2b78bdfb07f4fee0339), [확정 설계 4절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md). [공통 기간·수급 모델](../src/market/phase15-model.mjs)에서 실제 순수급 관측 구간의 누적과 시계열 가격 변화량을 분리. 기존 flowWindow 산식은 단일 모델로 이동(기존 analytics re-export 유지), 동일 단위/순수급 정의·실제 구간·추정 여부·연속 일자 필수. 관측일은 대상 구간 종료일과 별도, 최신 실제 대상 종료일 기준 기간을 (이전 달력 경계, 종료일]로 명시(1일 누적은 1일, 1주는 7일), 부분 교차·중복·공백·미래 대상일·합계 범위 오류 시 누적값 보류. 기존 포괄 날짜 합산 fixture의 1개월 시작일은 이 규칙에 맞춰 2026-11-16으로 수정(실자료 변경 아님). 기존 CFTC 포지션을 기관 현물 매수도 대체로 사용하지 않음.
- [카드·변화 타일·상세](../src/ui/phase15-market-trends.mjs), [변화 타일](../src/ui/phase15-overview-ui.mjs), [관측점 상세](../src/ui/phase15-scalar-chart.mjs): 승인된 입력의 경우 순수급 누적·대상 구간·추정 여부와 관측일 표시. 변화율/가격 상승·하락 색상 혼용 금지(중립 타일), 시계열은 원래 관측점만 표시. 부호 전환은 연속 관측 구간의 바로 이전값과 현재값 부호가 반대인 경우만 기록. 실제 승인 원천 envelope 없음, 원천 연결 판정 변화 없음.
- 검증 [모델·타일 신규 2건](../tests/phase15-analytics.test.mjs), 기존 [수급 fixture](../tests/phase15-presentation.test.mjs) 포함 관련 총 104/104 통과, 실패 0 (2026-12-27 KST Node 24.24.0). 합성 fixture만, 실브라우저 로그인/RLS 및 실제 원자료·패리티 미확인.
- 등록 47+12, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36, 완전 패리티 0/59. 2단계 371/587, 핵심 57/73, 운영수용 0 유지. 10개 수집 결정 대기, 기존 승인 5종/Supabase 범위 유지. 외부 실제 신규 수집/DB 쓰기/2.5/배포/main/발송/계정·권한·결제 변경 없음.

# 배치 21 · 복수 지표의 변화 타일 및 본인 보관자료 탭 경계
- 기준일 2026-12-27 KST, 시작 HEAD [08f1c52](https://github.com/whsmac/investlab-test-pages/commit/08f1c52dd60909323f562322e4b5bc7d119c553a), [확정 설계 4~5절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md). [변화 타일 모델](../src/market/phase15-analytics.mjs), [UI](../src/ui/phase15-overview-ui.mjs): 기준금리 하한·상한(bp), 실적 성장률·이익률(%p)을 각각 별도 표시. 복수 단위/방향을 임의 하나의 점수·수익률로 합산하지 않고 중립 색상으로 분리; 기존 선별 FOMC 표본 및 전망만 있는 실적은 현재 변화로 표시하지 않음. 기간 선택의 기존 완전성·판본 규칙 유지; 새로운 원천 연결 없음.
- [본인 자료 UI](../src/ui/phase15-market-trends.mjs), [화면 안내](../market-trends.html): 기존 본인 보관 5개 지표 및 M2 수정 이력이 현재 탭에서 개인 인증 후 표시되는 계약과 임시 관심종목의 탭 경계를 일치시킴. 탭이 숨겨질 때 표시된 본인 관측 행/판본/선택값 해제, 조회 진행 중에도 generation 변경으로 늦은 응답 무효화. 다시 보려면 명시 클릭 및 기존 연결을 통한 본인 인증 필요. 개발 판단으로 기밀성 우선; 다른 탭/앱을 확인 후 돌아오면 재조회가 필요할 수 있음. 새로운 SDK/API, 실제 인증/API 요청, 개인 데이터 저장/권한 변경 없음.
- [복수 변화 타일 신규 모델·DOM 검증](../tests/phase15-structured.test.mjs) 1건, [전체 합성 통합검증](../tests/phase15-application-integration.test.mjs) 확장: 합성 기존 세션과 M2 정확 보관 문서 2개(나머지 4종 fixture 자료 미제공), 성공 표시 후 탭 이탈 시 카드/갱신 상태의 판본·정보 제거, 인증 중 탭 이탈 시 추가 SELECT 없이 중단, 실제 공동 읽기 경로 5개 각 1번 유지(합성 fetch). 관련 전체 105/105 통과 실패 0(2026-12-27 KST, Node 24.24.0). 합성 SDK/인증 및 fixture 수치/판본이며 실제 계정/RLS/브라우저 환경 검증 아님.
- 등록 47+12, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36, 완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지. 10개 공식 지표 신규 수집 보류. 기존 승인 미국 5종 반복/개인 Supabase 범위 유지, 신규 실제 관측값 수집/DB 쓰기/2.5/TEST/main/발송/권한/자격증명/결제 변경 없음. 다음: 기존 자료 연결 여부와 실제 사용 검증 잔여 기준, 원천 권리·정의 보류 존중.

# 배치 22 · 갱신 상태 탐색/항목 바로가기 및 잔여 경계
- 기준일 2026-12-27 KST. 시작 HEAD [ee71a9b](https://github.com/whsmac/investlab-test-pages/commit/ee71a9b9aa6029810400b804065356001685f889). [갱신 상태 모델](../src/market/phase15-update-ledger.mjs), [화면](../market-trends.html), [UI](../src/ui/phase15-market-trends.mjs). 기존 60개 갱신 상태 세부 목록에 전체·Hansuk 결정 대기·자료 확인 필요·기준일 있는 정상/보존 원문 읽기·수집 실패/지연/충돌 필터, 항목 한글명/ID 검색, 전체/현재 표시 수, 각 항목으로 이동 링크 추가(개발 판단의 탐색 편의, 데이터 수집 및 완전 수용 판정과 무관). 모바일 입력/선택 영역 최소 44px, 결과 없음 명시. 전체 60 행 원본 및 읽기/수집 구분 유지, 기간 변경에도 검색/필터 유지, 필터 조작에는 추가 읽기·수집·저장/권한 변경 없음. 실제 기준 이후 관측일 주입 시 상태 판본·기준일·발표시각 숨김. 모호한 월 정밀도 일자 거부. 정상 읽기 항목을 수집 성공으로 해석하지 않음.
- [상태 필터 단위 신규 1건](../tests/phase15-update-ledger.test.mjs), [전체 합성 통합검증](../tests/phase15-application-integration.test.mjs)에 승인 10개→CPI 2개·검색 미일치·전체 복원·바로가기·기간 변경 유지 검증 추가. 관련 테스트 누적 106/106 통과 실패 0(2026-12-27 KST Node 24.24.0). 실제 Chromium 실행 바이너리 확보되지 않아 레이아웃/사용성 및 실인증/RLS 미검증.
- 현 시점 읽기 전용 GitHub HEAD 재확인: main [9b0c3ba](https://github.com/whsmac/investlab-test-pages/commit/9b0c3ba0e838987e4d7f26931fac311d037631b7), 2단계 [7f08694](https://github.com/whsmac/investlab-test-pages/commit/7f08694971afc20c2d5c7272f63cec567514375a)로 배치 01과 동일; 새 데이터 확보 기록 발견 없음. 두 브랜치 쓰기/병합/배포 없음. 실제 원천 재조회/재검증하지 않음.
- 47/47 지표 + 12/12 화면 항목 등록, 공용 5(+금), 선별 1, 본인 조건부 5, 미연결 36, 완전 패리티 0/59 ([대장](./phase15-parity-progress-20261226.md) 2026-12-27 기준). 2단계 371/587·핵심 57/73·운영수용 0 그대로. 10개 공식 새 수집은 Hansuk 결정 대기, 기존 미국 5종 및 Supabase 승인 범위 그대로. NY Fed/BEA/민간·반도체/히트맵 구성 및 원문·접힌 참조선·관심종목 영구 경로는 별도 권리/정의/저장 결정 전 보류. 1.5 실제 개발 완료·운영수용을 과장하지 않음. 다음: 기존 승인 자료와 신규 승인 범위를 구분해 실제 원천·저장판 및 실브라우저 대조 가능한 시점에 연결/검증; 수용은 항목별 체크리스트를 기준으로 함. 2.5·TEST/main·실발송·결제/권한/자격증명 변경 없음.

# 배치 23 · 계약가격·브리핑·재고·용어 보존 원판 선택
- 기준일 2026-12-27 KST, 시작 HEAD [f0abfb7](https://github.com/whsmac/investlab-test-pages/commit/f0abfb7bc56e5d94198262948edf644fde9f9174), [확정 설계 6~9절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md). [공통 보존판 선택기](../src/market/phase15-edition-selection.mjs), [계약 원표](../src/market/phase15-contract-editions.mjs), [원문 자료](../src/market/phase15-section-editions.mjs): 기본 최신 보존판, 정확한 (기준일, version) 식별자로 검증된 과거 원본 선택. 동일 기준일·가용시각의 판본 충돌(과거 포함), 미확인 가용시각, 미래 판본은 표시 거부. 선택값이 없어진 경우 최신값으로 묵시 대체하지 않음. 원본 저장 변경/복제 없음.
- [공통 선택 UI](../src/ui/phase15-edition-select-ui.mjs), [표·밴드 UI](../src/ui/phase15-contracts-ui.mjs), [브리핑·재고·용어 UI](../src/ui/phase15-editions-ui.mjs), [전체 화면](../src/ui/phase15-market-trends.mjs): 계약가격 원표/표 셀/밴드/갱신 상태는 같은 선택판 사용, 미발표/누락 셀을 다른 판으로 채우지 않음. 원문 텍스트도 선택판 그대로, 기간 선택에도 보존판 선택 유지. 과거 보존판을 최신 원천 상태나 실제 수집 성공으로 오인하지 않도록 대장 표시. 실제 승인된 원천 archive가 없는 현재 화면에는 새 자료를 생성하지 않음.
- 검증: [계약 판본 모델·DOM 1건](../tests/phase15-contract-editions.test.mjs), [원문 판본 모델·DOM 1건](../tests/phase15-section-editions.test.mjs), 기존 회귀 포함 108/108 통과 실패 0(2026-12-27 KST Node 24.24.0). 합성 원문/표 수치만, 실자료·실브라우저·인증/RLS 미검증.
- 등록 47+12, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36·완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지. 공식 10개 신규 수집 결정 대기 및 기존 5종/Supabase 승인 범위 유지. 외부 실제 자료 신규 수집/DB/2.5/TEST/main/발송/결제·권한·자격증명 변경 없음. 다음: 기존 승인 원천 저장 판본 소비 시 scalar 투영 및 명시적인 권리/중복 경로 검증.

# 배치 24 · 기존 공용 스칼라 보존판 읽기 계약 및 수정 이력 표시
- 기준일 2026-12-27 KST. 시작 HEAD [fc45d9b](https://github.com/whsmac/investlab-test-pages/commit/fc45d9ba5b79d8c0b0dc90d9bd35505e7ce0fb66), [확정 설계 3~5절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md). [공용 스칼라 소비기](../src/market/phase15-scalar-archive.mjs), [스냅숏 계약](../src/market/phase15-snapshots.mjs), [공통 읽기 모델](../src/market/phase15-model.mjs): 기록된 승인 근거와 단일 원천·단위·정의·정밀도에 정확히 맞는 기존 저장판 입력만 허용하는 구조. 운영 구성 목록은 빈 배열, 입력 payload가 승인/경로를 등록할 수 없음. 기존 연결과 개인 보존판, 제한 자료(VIX/VXN/HY/FINRA)를 새 경로로 대체하지 않음. 동일 관측일/판본의 값 충돌 및 동시 가용 판본 충돌은 차단; 가용시각 기준 원래 수정 이력 보존. 수집 중복·DB 조회/쓰기·새 원천 없음.
- [수정 이력 UI](../src/ui/phase15-scalar-revision-ui.mjs), [시장동향 UI](../src/ui/phase15-market-trends.mjs), [변화 타일](../src/ui/phase15-overview-ui.mjs), [분석](../src/market/phase15-analytics.mjs), [갱신 상태](../src/market/phase15-update-ledger.mjs): 원래 관측값, 단위, 기준일, 수집시각, 판본과 출처를 관측일별 선택 표시. 물가 원지수와 파생 전년비를 혼용하지 않으며 실제 12개월 전 관측 누락 시 전년비 미표시. 보존판 표시를 신규 수집 성공·모델 적격으로 판정하지 않음. 실제 승인된 스칼라 공용 archive 연결은 없음.
- 검증 [4건](../tests/phase15-scalar-archive.test.mjs): 과거 가용시각/정정판·물가 원지수/전년비(합성 13월), 원천/정밀도/단위/개인 범위·중복 경로·판본 충돌 거부, 빈 운영 구성/기존 4개 loader·선택 UI, 읽기와 수집 상태 분리. 전체 112/112 통과 실패 0 (2026-12-27 KST Node 24.24.0). 합성 fixture 및 DOM 검증이며 실자료·실브라우저·실인증/RLS 검증 아님.
- 등록 47+12, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36, 완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지. 공식 10개 신규 수집 결정 대기, 기존 5종/Supabase 승인 범위 유지. 외부 신규 수집/DB 변경/2.5/TEST/main/발송/결제·권한·자격증명 변경 없음. 다음: 복합 구조형 보존판의 충돌 및 가용시각 정합성.

# 배치 25 · 구조형 관측·전망판의 동일성 및 가용시각 검증
- 기준일 2026-12-27 KST, 시작 HEAD [acd6392](https://github.com/whsmac/investlab-test-pages/commit/acd6392bf93592480176a921d3c561bf93866e6e). [확정 설계](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md). [스냅숏 계약](../src/market/phase15-snapshots.mjs): 복합형 actual/forecast history에서 현재 승자판뿐 아니라 조회 기준시각 이전 전체 보존판의 동일 식별자/동시 가용 판본 충돌 차단. 객체 속성 순서만 다른 동일 원본은 재추가하지 않음. malformed 가용시각·원천/단위/산식/기준 불일치 거부. 같은 전망 발행일·판본에 다른 수집시각으로 분절된 행은 완전한 단일 전망판임을 입증할 별도 원천 manifest가 없으므로 보류(보수적 개발 판단); 미래 가용행을 섞지 않음. 기존 actual·forecast 원본 revision 및 원 단위/산식 투영. 기존 단일 스냅숏 legacy 조회에도 과거 충돌/다른 경로 및 제한 자료 거부 적용. 실제 구조형 신규 원천 및 저장 경로 연결 없음.
- 검증 [구조형 신규 1건](../tests/phase15-structured.test.mjs), [스칼라 legacy 신규 1건](../tests/phase15-contracts-snapshots.test.mjs). 과거 정정판·이후 조회, 동일 값 다른 key 순서, 과거 충돌·가용시각 오류·원천/정의 변경·분절 전망판 거부. 전체 114/114 통과, 실패 0 (2026-12-27 KST, Node 24.24.0). 합성 테스트·DOM 검증만; 실제 수용 증거와 혼동하지 않음.
- 47+12 항목 등록, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36 / 완전 패리티 0/59·2단계 371/587·핵심 57/73·운영수용 0 유지. 공식 10개 결정 대기, 기존 승인 5종/Supabase 동일, 자료 신규 수집/DB 변경/2.5/TEST/main/발송/권한·결제·자격증명 변경 없음. 주요 잔여는 승인된 실제 보존판의 접속·복원/인증·RLS 및 트래커 나란히 검증, 미연결 원천의 승인·정확한 정의/이용권, 실브라우저(환경에 실행 가능한 Chromium 본체 미확보) 및 관심목록 영구 보관 경로 확인. 승인되지 않은 연결은 구조형 계약을 마련했다는 이유만으로 활성화하지 않음.

# 배치 26 · 기존 개인 보관자료 일부 복원과 누락 범위 명시
- 기준일 2026-12-27 KST, 시작 HEAD [35983cc](https://github.com/whsmac/investlab-test-pages/commit/35983cc48a158ace642543d4da79e4b974195c3d). [확정 설계](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md), 배치 05~06의 고정 보관 키·승인 원장 유지. [H.4.1/Treasury 복원](../src/market/phase15-private-archive.mjs), [M2 복원](../src/market/phase15-private-m2.mjs): 기존 명시 인증과 고정 키 조회가 정상 응답했으나 일부 정확 문서가 없는 경우, 독립적으로 확인된 보존판만 표시. 미복원 범위를 관측일/발표일로 기록, 누락 분할의 양쪽 관측을 연결하지 않음. M2의 원문별 기존 decoder를 유지하고 누락판이 있으면 복원된 발표판만 비교, 최신 실제 발표라고 간주하지 않음. 빈 전체·권한/오류·타인·중복·미확인·잘못된 판본은 기존처럼 거부. 배치 05~06에서 확인한 SDK의 select/in/eq/like/limit/getUser 경로와 권한 그대로이며 새 API 및 SQL 사용 없음.
- [시장동향 UI](../src/ui/phase15-market-trends.mjs): 일부 복원 항목과 미복원 문서 범위 및 마지막 복원 관측값 명시, 기간 비교도 복원 자료 기준으로 명시. 전체 자료 읽기 성공과 일부 복원 구분, 과거 자료를 현재 시장 상태 타일의 정상 자료로 집계하지 않음. 보수적 처리로 불일치 자료는 부분 복원으로 우회하지 않는다. 본인 탭/인증 경계 및 수집 상태 미확인 유지; 실제 자료 수집·저장·재검증 없음.
- [H.4.1/Treasury 신규 1건](../tests/phase15-private-archive.test.mjs), [M2 신규 1건](../tests/phase15-private-m2.test.mjs), [전체 합성 페이지](../tests/phase15-application-integration.test.mjs) 확장. 정상 빈 응답일 때만 기존 고정 키 중 나머지를 조회하도록 합성 호출 수 5→6 기대값 변경. 과거/최신분할 누락·인증/손상/중복 차단·M2 과거판 표시·해제 검증. 전체 116/116 통과 실패 0 (2026-12-27 KST Node 24.24.0). 실제 사용자 세션/RLS·실브라우저/트래커 대조 아님.
- 등록 47+12, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36·완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지. 공식 10개 신규 수집 Hansuk 결정 대기, 기존 승인 5종/Supabase 범위 동일, 실제 DB/권한/2.5/TEST/main/발송/결제·자격증명 변경 없음.

# 배치 27 · 기존 환율 원천 전환 구간의 변화율 및 차트 정확성
- 기준일 2026-12-27 KST, 시작 HEAD [c64ccb9](https://github.com/whsmac/investlab-test-pages/commit/c64ccb97b923312ceac04fc0ba43d1697f0dcaf8), [확정 설계 4절](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md)과 배치 02의 공통 FX reader 및 배치 14의 관측점별 원천 링크. 두 기존 원장 게시 파일/중복 날짜의 H.10 우선/이후 Yahoo 보조 관측 병합은 변경하지 않음. [기간 모델](../src/market/phase15-model.mjs): 기본 설계의 가격 지수화 및 기간 수익률은 동일 원천 내에서 유지. 두 원천의 관측 정의와 시각의 동일성 미확인 상태에서 원천 경계 또는 미확인 원천을 포함하는 기간은 동일 기준 수익률 보류 및 원천 경계로 차트 선 분리. 사용자가 실제 값/출처는 볼 수 있도록 원본 관측을 유지하고 원천 비교 검증 전 동일 기준 등락으로 설명하지 않는 보수적 개발 판단. 원본/기존 포트폴리오 산식 변경 없음.
- [상세/스파크 차트](../src/ui/phase15-scalar-chart.mjs): 원천 전환 포함 기간에만 KRW/USD 원단위 및 중립 색상, 지수화 보류 안내; 동일 원천 기간은 시작값=100 유지. 실제 관측점별 기존 게시 원천 링크를 유지. 공통 수익률·그룹 변화 타일 및 요약에 별도 가짜 변화값 투입 금지. 데이터 새 수집·과거값 재검증·외부 공식 원천 접근 없음.
- 검증 [FX 신규 1건](../tests/phase15-fx-reuse.test.mjs), [차트 신규 1건](../tests/phase15-scalar-chart.test.mjs), 기존 합성 FX 교차구간 산식 테스트는 이번 보수적 표시 정책에 따라 수정. 동일 원천 비교, 교차 원천 보류, 원본 불변, 원단위/지수 차트 분리·관측점 source link, 기존 두 파일 1회씩 읽기. 전체 118/118 통과 실패 0 (2026-12-27 KST Node 24.24.0). 실자료·실인증/실브라우저·형님 트래커 수용 미검증.
- 47+12 등록, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36·완전 패리티 0/59, 2단계 371/587 핵심 57/73 운영수용 0 유지. 공식 10개 신규 수집 Hansuk 결정 대기, 기존 승인 5종/Supabase 범위 유지. 외부 수집·DB 변경·2.5·TEST/main·발송·권한/결제/자격증명 변경 없음.

# 배치 28 · 확정 59개 × 6개 실대조 기준의 검토표 자동 생성
- 기준일 2026-12-27 KST, 시작 HEAD [727a717](https://github.com/whsmac/investlab-test-pages/commit/727a717ac4c4c52f1b3349f71db8fd94981b4b1f), [공식 체크리스트](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-25-tracker-parity-checklist-20261225.md)의 여섯 수용 기준. [로컬 개발용 검토표 생성 도구](../tools/phase15-review-plan.mjs)는 등록부·기존 패리티 대장·수집 보류 정책을 한 번 대조하여 공식 59항목의 화면 위치/대장 상태/수용 판정/잔여/권리/6개 실제 대조·기준일/출처·근거 및 나란히 검토란을 생성. 중복/누락 대장 행은 오류; 금 보조 항목은 59 수용 분모에서 제외. 실행: `node tools/phase15-review-plan.mjs` (Markdown), `node tools/phase15-review-plan.mjs --json` (구조적 검토표). 실제 시장값·트래커 자료·개인 자료를 읽지 않으며 출력은 로컬 검토용, 데이터 수집/DB/화면/수용 원장 수정 없음.
- 검토 순서(개발 편의): 현재 대장상 공용 읽기 5개 → 선별 FOMC/본인 조건부 6개 → 나머지 48개(권리 및 기존 연결 조건 확인 후). 59 × 6=354개 검토 필드 생성, 공식 10개 수집 보류 따로 표시. 모든 실대조 필드는 미실시/근거 없음으로 생성하여 등록·합성검증을 실제 수용으로 오인하지 않음. 승인 대기 항목을 반복 요청하지 않고 권리 및 증거 미확인 상태 그대로 유지. 개인 관측값/인증 정보는 GitHub에 기록하지 않음.
- [검토표 신규 2건](../tests/phase15-review-plan.test.mjs): 59 고유 ID, 6기준 354칸, 10개 정확 수집 보류, 기준별 실대조 미실시, 대장 누락/중복 오류, 기록된 판정과 새 실대조 결과 독립. 관련 전체 120/120 통과 실패 0(2026-12-27 KST Node 24.24.0). 검토표는 실제 검토 결과가 아니다.
- GitHub 기존 2단계 [7f08694](https://github.com/whsmac/investlab-test-pages/commit/7f08694971afc20c2d5c7272f63cec567514375a), main [9b0c3ba](https://github.com/whsmac/investlab-test-pages/commit/9b0c3ba0e838987e4d7f26931fac311d037631b7) 동일 확인(2026-12-27 branch compare). 신규 보관 승인판의 공식 추가 기록 확인되지 않음. 실 Chromium 바이너리 미확보 상태 유지. 등록 47+12, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36 / 완전 패리티 0/59·2단계 371/587·핵심 57/73·운영수용 0 유지. 기존 미국 5종/Supabase 승인 유지, 공식 10개 신규 수집 결정 대기. DB/2.5/TEST/main/발송/결제·권한·자격증명 변경 없음.
- 다음 실제 수용 전환: 기존 승인 경로에서 새로 기록된 보관판만 연결, 실브라우저 환경의 fixture 검증 및 실제 본인 인증/RLS와 트래커 대조. 미연결 원천은 출처·약관 및 범위 확정 전 접근/수집 금지. 검토표로 실증 완료 항목만 별도 판정하고 다른 2단계 판정에 합산하지 않는다.

# 배치 29 · 실제 기존 1단계 게시 산출물 한 번 읽기 및 1.5 화면 연결 검증
- 기준일 2026-12-27 KST, 시작 HEAD [a5112f1](https://github.com/whsmac/investlab-test-pages/commit/a5112f17d0947490f4ce8d1610d4e3c219d6d394). main 및 gh-pages의 4개 파일 경로는 GitHub contents 404였으나, 기존 main [9b0c3ba](https://github.com/whsmac/investlab-test-pages/commit/9b0c3ba0e838987e4d7f26931fac311d037631b7)의 이미 완료된 [정기 작업 51914047398](https://github.com/whsmac/investlab-test-pages/actions/runs/51914047398) 및 [Pages 보관 산출물 17897879247](https://github.com/whsmac/investlab-test-pages/actions/runs/51914047398/artifacts/17897879247) (artifact 생성 2026-12-26 07:16:00 UTC)에서 기존 게시 파일 4개를 찾음. 정상적인 기존 reader와 1.5 실제 UI 모듈을 합성 DOM에서 한 번 실행한 [기준일·출처·표시 범위 증거](./phase15-existing-published-smoke-20261227.json). GitHub 산출물 메타데이터를 개별 관측 수집시각으로 사용하지 않음. 원천 직접 조회/신규 수집/원자료 별도 검증 없음. 기존 보관 파일 임시 복사본은 실행 후 삭제, 시장 수치 GitHub 저장 없음.
- [개발용 오프라인 smoke](../tools/phase15-published-artifact-smoke.mjs), [기존 합성 DOM 공통 fixture](../tests/helpers/phase15-dom-fixture.mjs) 및 [기존 통합 테스트](../tests/phase15-application-integration.test.mjs) 재사용. 실제 산출물에서 4개 정확 경로 + 기존 GitHub FOMC 선별 문서 1개 각 1회 읽기, 6기간 조작 전체 추가 요청 0. 48 지표 카드(보조 금 포함), 11 별도 화면 슬롯 + 갱신 상태 60행, 10개 보류, 보조 11업종 비교행 표시. 실제 원자료의 새로운 분석 검증이 아닌 기존 reader 결과의 UI 연결 실증. 정상 읽기/조회 가능과 수집 성공·실브라우저·최종 수용 구분.
- 실제 자료 연결 결과(2026-12-27 01:23 KST 실행):
  | 대상 | 최신 관측 기준일 | 기간 변화 및 이력 표시 | 기존 출처 |
  |---|---|---|---|
  | S&P 500·나스닥100 | 2026-12-24 | 6/6 변화·차트 | [지수 게시 파일](https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json) |
  | 미국 10년물·WTI·보조 금 | 2026-12-24 | 6/6 변화·차트 | [시장동향 게시 파일](https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json) |
  | 원/달러 | 2026-12-24 | 1일 변화 1/6, 차트 6/6; 원천 전환 기간 변화 보류 | [H.10 기존 이력](https://whsmac.github.io/investlab-test-pages/data/portfolio-public-history.json), [Yahoo 보조](https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json) |
  | 기준금리 목표범위 | 2023-09-20 선별 발표 표본 | 과거 관측 차트 1개월/6개월/1년/3년, 변화/현재 정책 확인 보류 | [기존 FOMC 자료](./phase2/fomc-source-samples-20261215.json) |
  - 기존 종가 요약은 2026-12-24 대 12-23 부분 표시. 3년 비교 실제 기준일은 2023-12-22(첫 5개 지수·금리·유가·금); 시장 수치 신규 저장 없음. 정확 일별 거래일/참조기준/형님 트래커 나란히 수용 및 실제 브라우저 검증은 별개.
- 기존 합성 전체 회귀 **120/120 통과, 실패 0**, 추가 실제 게시 보관본 연결 smoke 1회 통과 (2026-12-27 KST Node 24.24.0). 등록 47+12, 공용 5(+금) 실제 보관본의 합성 DOM 표시 실증으로 진전, 선별 1 실제 과거 비교, 본인 조건부 5·미연결 36, 완전 패리티 0/59. 2단계 371/587·핵심 57/73·운영수용 0 유지. 10개 공식 신규 수집 보류, 기존 승인 5종/Supabase 범위 유지. 수집기/스케줄/DB/실발송/2.5/TEST/main/권한·결제·자격증명 변경 없음.

# 배치 30 · 실제 기존 게시본 증거를 수용 검토표에 연결
- 기준일 2026-12-27 KST, 시작 HEAD [aa76999](https://github.com/whsmac/investlab-test-pages/commit/aa76999675af462d885ff7e8cf3ec363af095bc5). [실대조 검토표](../tools/phase15-review-plan.mjs)에 배치 29의 [실제 기존 게시본 표시 근거](./phase15-existing-published-smoke-20261227.json)만 연결. 공용 5+선별 1 및 시장종가 부분 요약/갱신 상태 2개, 합계 8/59의 사전 근거(실제 관측 기준일·출처 링크·기간 변화/차트 유무)를 별도 필드에 투영. 나머지 51개에 실제 값 표시 근거를 만들지 않으며, 금은 보조이므로 59 수용 분모에서 제외. 354개 정식 기준의 실대조 결과 및 형님 확인은 모두 미실시 유지. 8건은 수용 완료 수가 아님.
- [기존 작업 성공 기록](https://github.com/whsmac/investlab-test-pages/actions/runs/51914047398/job/160505712639) 단계 14~16, 22~23, 25~26, 30, 32의 success 및 기존 Pages 산출물 존재 확인. [별도 evidence 산출물](https://github.com/whsmac/investlab-test-pages/actions/runs/51914047398/artifacts/17898937097)은 보고서 이름과 메타데이터만 확인 후 임시 사본 삭제; yahoo-public-review.json의 게시시각이 별개 가격 보고서임을 확인. 이 수치를 시장동향/지수/FX 개별 수집시각으로 옮기지 않음. 선택적 단계 성공 및 산출물 생성시각은 각 항목 신규 수집 성공이나 최초 가용시각의 증거가 아님. 실제 공개 자료 원본 재수집/재검증/새 보존본/DB 쓰기 없음.
- [검토표 신규 2건](../tests/phase15-review-plan.test.mjs): 증거의 대상·원천·기간·실조회 횟수·기준일 확인, 잘못된 ID/VIX/미승인 원천/중복/미래 관측/완료 판정 주입 거부, 8개 사전근거와 정식 354 검토칸 분리. Node 24.24.0 전체 합성 회귀 122/122 통과 실패 0(2026-12-27 KST). 기존 실제 29차 smoke 결과 재사용, 원본 재실행하지 않음.
- 등록 47+12, 공용 5(+금) 실자료의 합성 DOM 표시 실증, 선별 1, 본인 조건부 5, 미연결 36, 완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지. 공식 10개 신규 수집 Hansuk 결정 대기, 기존 승인 5종/Supabase 범위 유지. 실제 DB/TEST/main/2.5/발송/권한·결제·자격증명 변경 없음. 다음: 기존 게시 원천에서 이미 기록된 보고서 생성일/실제 발표일/수집시각을 구분하여 누락 메타데이터만 표시.

# 배치 31 · 기존 게시본 생성 기준일과 원천 발표/수집시각 분리
- 기준일 2026-12-27 KST, 시작 HEAD [60a9cd8](https://github.com/whsmac/investlab-test-pages/commit/60a9cd84d2e7753dbd2f80966c4fab7fa2551b3e). 기존 공식 저장소의 [지수 collector (2930ace)](https://github.com/whsmac/investlab-test-pages/blob/2930ace/scripts/yahoo_market_indices_test.py) 및 [시장동향 collector (2930ace)](https://github.com/whsmac/investlab-test-pages/blob/2930ace/scripts/yahoo_market_trends_test.py)에서 보고서의 generated_on 필드가 생성일임을 확인. 신규 외부 API/라이브러리/원천 구현이 아님. [기존 지수 loader](../src/market/load-published-market-indices.mjs)의 기본 Map 반환 및 기존 1단계 호출은 동일, 1.5가 명시 요청할 때만 같은 파일에 이미 있는 generated_on 메타데이터 전달. 추가 fetch·수집·저장·수치 재검증 없음. [공통 모델](../src/market/phase15-model.mjs)에서 유효한 생성일(최신 관측일 이상·조회 기준일 이하)만 sourceReportGeneratedOn으로 투영. 누락/잘못된 날짜/미래 날짜는 메타데이터만 미확인, 기존 관측값을 버리거나 값을 채우지 않음. 기존 시장동향 3종 및 지수 2종의 생성일을 sourcePublishedOn으로 오인하지 않음. 실제 FOMC/M2 발표일은 원천 발표일로 유지.
- [갱신 대장](../src/market/phase15-update-ledger.mjs), [표시 정책](../src/market/phase15-presentation.mjs), [UI](../src/ui/phase15-market-trends.mjs): 기존 파일 생성 기준일/원천 발표일/관측일/수집시각을 분리 표시. 생성일로 마지막 수집 성공·실제 게시시각·버전을 생성하지 않음. 오프라인 한정·다른 원천·미래 좌표에는 생성일 표시 제한. 1.5 화면에만 해당 메타데이터 노출, 1단계 기존 포트폴리오 데이터/산식 그대로.
- [모델/loader 신규 1건](../tests/phase15-market-trends.test.mjs), [갱신 상태 신규 1건](../tests/phase15-update-ledger.test.mjs), [합성 전체 화면](../tests/phase15-application-integration.test.mjs) 보완. 이전 시장동향 생성일 테스트의 sourcePublishedOn→sourceReportGeneratedOn 기대값 변경(기존 파일의 생성일과 발표일 분리). 기존 loader 반환/정확 경로·선택 메타데이터, 생성일 누락/무효/미래 차단 및 공개 파일 생성일 수집 성공 오인 방지. 전체 124/124 통과, 실패 0 (2026-12-27 KST Node 24.24.0). 배치 29의 실제 보관 산출물 smoke 증거는 해당 시점 코드의 근거로 유지; 신규 배치에서 실자료를 반복 읽지 않았음.
- 47+12 등록·공용 5(+금) 기존 실제 보관본 합성 DOM 표시 확인·선별 1·본인 조건부 5·미연결 36, 사전 근거 8/59, 완전 패리티 0/59. 2단계 371/587, 핵심 57/73, 운영수용 0 불변. 공식 10개 신규 수집 결정 대기, 기존 승인 5종/Supabase 범위 그대로. 실제 수집/DB/TEST/main/2.5/발송/권한·결제·자격증명 변경 없음. 남은 실제 수용 병목은 실브라우저 실행 환경/본인 인증·RLS, 트래커 나란히 대조/정확한 상세 참조선, 원천 권리와 부족 관측/저장판. 추가 자료 승인 없이 59개 완전 수용을 선언하지 않음.

# 배치 32 · M2 실제 기존 보관본 식별자 확정 및 저장 근거 분리
- 기준일 2026-12-27 KST, 시작 HEAD [0cfabb1](https://github.com/whsmac/investlab-test-pages/commit/0cfabb14ef32c5337babd94d84e4323ff9ae7cac). [기존 2단계 실제 보관 검증 기록](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/candidate-bundle-20261225-m2-edition-history.md)(2026-12-25)의 저장 문서 2건·37 발표판·53 관측월·629 저장행(첫 관측 53/수정 423/동일 153)을 재사용. 원자료 값 재수집/재검증 없음. 이미 승인된 본인 TEST 보관 범위의 두 문서 계열에 한해서 집계 및 정확 키 확인 SELECT 실행. 첫 조건은 보관 검토일과 원천 발표일을 동일시하여 metadata_match=false(2 문서·1 소유자 일치, 키 미반환); 기존 decoder와 일치하도록 마지막 releaseDate와 reviewDate를 별도로 검사한 수정 집계에서 2건·1 소유자·각 계열 1건·revision=1·자료 형식/범위/series/발표일 일치 확인. 실제 관측값, 소유자 ID, 원문 출력·저장 없음. DB 쓰기 0, 인증 및 RLS 변경/우회 없음; 관리 connector의 메타데이터 확인은 Hansuk 본인 세션의 RLS 시험이 아니다.
- [M2 보관 키](../src/market/phase15-m2-receipts.mjs) 두 문서 모두 정확 키 확정(최신 저장 발표일 2026-12-22). [본인 읽기](../src/market/phase15-private-m2.mjs)에서 기존 접두어 like 조회 제거, 두 정확한 document_key와 module·본인 user_id 동시 eq, 같은 접두어의 다른 판은 거부. 추가 판도 기존 승인 보관판의 정확 키 기록 전 자동 읽기 없음. 기존 SDK/API 방식 유지; [공식 eq 문서](https://supabase.com/docs/reference/javascript/eq)·[getUser 문서](https://supabase.com/docs/reference/javascript/auth-getuser) 및 [변경기록](https://supabase.com/changelog) 2026-12-27 확인. 기존 본인 인증 전후 확인·탭 해제·빈 판본 부분 복원 계약 유지. 외부 신규 자료/API 추가 없음.
- [M2 별도 저장 증거](./phase15-existing-m2-storage-20261227.json)를 [실대조 검토표](../tools/phase15-review-plan.mjs)에 별도 저장 사전 근거 1건으로 연결(기존 실제 1.5 공개/선별 자료·섹션 합성 DOM 사전근거 8/59와 합산하지 않음). 354 정식 수용 칸 및 실제 1.5 개인 계정 표시·본인 RLS 모두 미검증 유지. 숫자는 위 기존 2026-12-25 검증 및 2026-12-27 TEST 메타데이터 근거이며 시장 관측값 아님.
- [개인 M2 테스트](../tests/phase15-private-m2.test.mjs), [전체 화면 합성 테스트](../tests/phase15-application-integration.test.mjs) 정확 키·동일 접두어 거부·추가 wildcard 0 검증으로 수정; [검토표 신규 1건](../tests/phase15-review-plan.test.mjs). 관련 전체 **125/125 통과 실패 0**(2026-12-27 KST Node 24.24.0). 실제 개인 계정 표시 및 실브라우저 패리티는 아직 미확인. 
- 47+12 등록·공용 5(+금) 실제 보관본 합성 DOM 표시·선별 1·본인 조건부 5·미연결 36, 사전 표시 근거 8/59와 별도 M2 저장 근거 1, 완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지. 공식 10개 신규 수집 Hansuk 결정 대기, 기존 승인 5개 미국 지표/Supabase 저장 범위 유지. 실제 수집·DB 쓰기·2.5·TEST·main·발송·권한·계정·결제 변경 없음. 후속은 남은 본인 보관자료 기존 식별 근거 및 정식 브라우저/트래커 대조 준비; 권한·자료 승인 없이 실제 수용 전환 금지.

# 배치 33 · 기존 H.4.1/2년물 보관 범위를 실대조 워크시트에 분리 연결
- 기준일 2026-12-27 KST, 시작 HEAD [6923414](https://github.com/whsmac/investlab-test-pages/commit/6923414497be4305fbf95e9a6befa21a79ec225b). [배치 06 기존 2026-12-26 식별 메타데이터](../src/market/phase15-private-archive-keys.mjs)만 재사용하여 [로컬 실대조 검토표](../tools/phase15-review-plan.mjs)의 별도 개인 저장 사전근거를 5개로 확장. 새 DB SELECT/관측값 재검증 없음. 기존 공개 8/59 표시 사전근거와 별도이며, 354개 정식 비교칸은 모두 미실시, 완전 패리티 0/59.
  | 지표 | 기존 식별 문서/원천 행 | 보관 원천 행 범위(실제 현재값 아님) | 기존 근거 |
  |---|---:|---|---|
  | 연준 총자산 | 1 / 1,252 | 2002-12-18~2026-12-09 수요일 | [2026-12-21 기존 H.4.1 보관 기록](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-937-939-fed-observations-20261221.md) |
  | 지급준비금 | 2 / 1,252 | 동일 | [2026-12-21 H.4.1 기록](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-937-939-fed-observations-20261221.md) |
  | TGA | 1 / 1,252 | 동일, 주간 잔액·일간 정의와 별도 | [2026-12-21 H.4.1 기록](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-937-939-fed-observations-20261221.md) |
  | 2년물 | 8 / 6,242 | 2000-01-03~2023-12-29 및 2026-01-02~12-14 명목 원천행 | [2026-12-21 Treasury 보관 기록](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/residual-926-927-treasury-history-private-intake-20261221.md) |
  | M2 | 2 / 629(이전 검증) | 마지막 저장 발표일 2026-12-22 | [2026-12-25 기존 M2 검증](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/candidate-bundle-20261225-m2-edition-history.md) 및 [배치 32 저장 증거](./phase15-existing-m2-storage-20261227.json) |
- 원천행 수를 2 Yr 유효값 수로 간주하지 않음. 마지막 원천행을 마지막 유효 관측/수집일로 간주하지 않음. 2년물 2024~2025 보관 공백과 H.4.1 주간 정의 명시. 기록 날짜·출처 링크·본인 RLS/실제 1.5화면 미검증 상태 표시. 표준 CLI에서만 기존 기록을 자동 장착(옵션 없이 호출한 순수 reviewPlan은 기존 증거 미부착). 증거가 승인이나 저장 완료 판정을 만들지 않음.
- [검토표 신규 1건](../tests/phase15-review-plan.test.mjs) 5개 보관 증거/8개 별도 표시 근거/예상 원천 행/공백/실대조 미실시 구분 확인. 관련 전체 **126/126 통과, 실패 0**(2026-12-27 KST Node 24.24.0). 47+12 등록, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36. 2단계 371/587 핵심 57/73 운영수용 0 불변. 공식 10개 신규 수집 결정 대기, 기존 미국 5종/Supabase 승인 유지. 신규 수집/DB 쓰기/2.5/TEST/main/발송/권한·자격증명·결제 변경 없음.
- 실수용 다음 경계: 실제 비배포 브라우저/본인 세션에서 5개 개인 보관 복원 및 59개 항목의 형님 실제 나란히 대조, 출처/참조 기준/누락 원천 확인 필요. 이미 확인된 기존 자료의 반복 검증과 합성 검토표 숫자 증가를 신규 실제 수용으로 삼지 않음.

# 배치 34 · Hansuk 후속 지시 보류 확정 및 독립 개발 종료
- 기준일 2026-12-27 KST, 시작 HEAD [2e82203](https://github.com/whsmac/investlab-test-pages/commit/2e822036a1854969cf6bf08b843af6c4bb4d6aa4). [중단 및 재개 대장](./phase15-resume-gates-20261227.md) 작성; 공식 10개 결정 대기 유지, 개인 계정 검증 6항목(기존 보관 5와 관심목록), 실제 환경·트래커 비교 59항목을 명시적으로 보류. [로컬 검토표](../tools/phase15-review-plan.mjs)에서 실행 보류를 기존 검토 결과(미실시)·조건부 저장 증거와 분리하며, 수집 보류 정책 및 원천 목록 그대로. 실계정/실자료/실환경/수집·권한·DB 변경 실행 없음. 새 외부 API/라이브러리 없음.
- [검토표 관련 테스트](../tests/phase15-review-plan.test.mjs) 신규 1건 포함 7/7 통과 실패 0 (2026-12-27 KST Node 24.24.0); 표준 CLI 59항목·354칸·10/6/59 각각 실행 보류·기존 표시 사전근거 8·개인 저장 사전근거 5 확인. 배치 33의 전체 회귀 126/126 기록 재사용, 전체 및 원자료 재검증하지 않음. 47+12 등록, 공용 5(+금)·선별 1·본인 조건부 5·미연결 36, 실제 완전 패리티 0/59. 2단계 371/587 핵심 57/73 운영수용 0 유지.
- 이미 완료한 독립 구현과 현재 잔여 목록 대조 결과, 승인/원천권리/실제 사용환경/계정 없이 유의미한 미완료 구현·검증 작업을 현재 확인하지 못함. 따라서 이 기록을 마지막으로 중단하고 위 재개 조건 충족 시 해당 범위 작업만 재개. 공식 10종 추가 수집 승인 재요청 반복 금지; 기존 승인 미국 5종·권리 범위 내 Supabase 유지. 2.5·TEST·main·실발송·결제·권한·자격증명 변경 없음.

# 배치 35 · Hansuk 공식 10개 1회 승인 집행 및 개인 보관
- 2026-12-27 KST, 시작 HEAD [2cf25ae](https://github.com/whsmac/investlab-test-pages/commit/2cf25ae54f1f6384fb4b3f09458005a7843e69b4). [승인 집행·출처·기간·실제 저장 검증 기록](./phase15-official-gap-intake-20261227.md). 기존 자료 우선, 신규 필요한 구간/필드만. 9개 지표 18문서 940행 실제 Supabase INSERT 및 정확 JSONB readback 18/18 확인; 157행 기존 CSV에서 추출, 783행 공식 신규, CPI 원천 결측 총 4행 포함. 근원 PPI 정의 보류, 12/23 H.4.1 관측 확인 실패 기록. 추가 수집·정기수집 확대 금지. 다음 배치에서 본인 읽기/표시 경로 연결. 실제 계정·실환경·형님 비교는 계속 보류.

# 배치 36 · 1회 보강판을 본인 조회·기간 화면에 연결 및 독립 작업 종료
- 2026-12-27 KST, 시작 HEAD [8cf2ac6](https://github.com/whsmac/investlab-test-pages/commit/8cf2ac63810691e90a61d2a6288b1860ceec2b6d). [실제 수집/저장 검증 기록](./phase15-official-gap-intake-20261227.md) 및 고정 18문서 identity를 [본인 읽기](../src/market/phase15-private-archive.mjs)에 연결. 별도 수집 경로/보존본 생성 금지. 원천/판본·SHA/유효좌표·권한 조건 및 기존과 중복 날짜 거부, ID별 실패 격리, 기존 보존 구간 병합, 누락·지연 명시. 일간/주간/월간/비정기 정확한 지원 기간만 표시. FOMC 효력일 기준과 기존 발표 표본 별도; BLS NSA 지수 전년비 및 SA 전월비/3개월 연율, 공식 결측/잠정치/고지/조회일 표시. 기준선과 산식 기존 공통 모듈 재사용. 실제 공개/공유/모델 경로 없음.
- 2026-12-27 Node 24.24.0 [전체 132/132 통과 실패 0](../tests/phase15-official-gap.test.mjs); [통합 합성 DOM](../tests/phase15-application-integration.test.mjs) 실제 이미 확보한 보강판 18개(로컬 임시 fixture)로 9개 표시 및 탭 이탈 해제/기존 정책 표본 복원 확인 1회 통과. 신규 합성 4건+검토표 1건, 기존 전체/모의 인증·저장판 검증 보강. 실제 Hansuk 개인 계정·RLS 또는 실브라우저 대조는 아님. 보강판 수치의 GitHub 보존 없음. 
- 패리티 대장: 등록 47+12, 기존 공용 5(+보조 금), 본인 조건부 10(공개 선별 FOMC는 fallback), 미연결 32, 기존 실제 게시본 합성 DOM 사전근거 8/59, 기존 개인 저장 사전근거 5 및 1회 저장 근거 9(중복 4), 실제 완전 패리티 0/59. 정식 354검토칸 미실시. 2단계 371/587 · 핵심 57/73 · 운영수용 0 유지. 실제 계정 검증 11(개인 보관 지표 10+관심목록), 실제 환경 59 보류.
- 추가 수집 10종 차단(9종 1회 집행 완료, 근원 PPI 정확 제외 정의 확인 보류). 12/23 H.4.1 관측 미확인, 추정 없음. 2.5/TEST/main/실발송/정기수집 확대/공유/결제/계정·자격증명·권한 변경 없음. 현 승인과 실제 개인 검증 보류 상태에서 유의미한 신규 독립 작업은 확인되지 않아 중단. 근원 PPI 정의, 기타 미연결 자료의 권리/허용범위, 실제 본인 세션/트래커 대조가 다음 경계.

# 배치 37 · Hansuk 전체 정기수집 승인 및 단일 공통 실행 경로
- 기준 HEAD [691445e](https://github.com/whsmac/investlab-test-pages/commit/691445e1d53fff3df0342513a699eebdeaa8b7ea), 2026-12-27 KST. [공식 승인·권리·공표주기·실행 계약](./phase15-recurring-collection-20261227.md). 기존 M2/CFTC 정기작업 실제 활성 확인, 기존 1단계 경로 및 원본 보존 재사용. 47개 지표 전수 분류: 신규 정기 대상 9, 기존 재사용 6, 원천권리/정의 보류 32. VIX/VXN 오프라인, ICE/HY/FINRA 차단 유지. 
- [정기수집 정책](../src/market/phase15-recurring-policy.mjs), [source parser](../scripts/parse-phase15-official-response.py), [append-only runner](../scripts/prepare-phase15-recurring.mjs), [receipt](../src/market/phase15-recurring-receipts.mjs) 및 [event](../src/market/phase15-recurring-events.mjs). 정확한 보관 문서키·series/variant·관측 날짜 비교, 동일 내용 미저장, 공식 BLS 정정만 새 판, CAS/serializable/owner table RLS/anon 보안 확인/오류 격리/정확 JSONB 재조회 SQL 생성. raw/SQL/개인정보 GitHub 미저장. 본인 읽기와 갱신 상태에 미래 receipt 및 event 연결, 기존 18문서와 12문서 재사용, 정기 실행 자체는 별도 등록 확인 필요.
- 기존 Supabase 2개 대상 테이블 RLS/FORCE 및 메타데이터/새 history SQL 두 그룹 SELECT 검증 성공. H4 12/24 날짜 원천 404 재확인, 12/23 관측 없는 상태, 보고서 재확정 전 수집 안 함. 신규 자료 0, DB write 0, 137/137 전체 테스트 통과 실패 0 (2026-12-27 Node 24.24.0). 실제 첫 자동 실행 및 장기 운용 미검증. 2.5/TEST/main/실발송/결제·권한·자격증명 변경 금지 유지. 1.5 정식 0/59, 2단계 371/587 핵심 57/73 운영수용 0 불변.

# 배치 38 · 공식 9종 정기작업 실제 활성화
- 2026-12-27 KST, 시작 HEAD [0724a32](https://github.com/whsmac/investlab-test-pages/commit/0724a3214cf9fc67068913078c80430755d720d7). [실제 활성 및 실행 계약](./phase15-recurring-collection-20261227.md). 단일 ChatGPT condition-watch 생성·활성 확인, 매일 07:30 KST, 최초 2026-12-28 07:30 KST 예정. 기존 M2/CFTC 작업 활성 유지, 중복 없음. 9종 신규 정기 실행 준비/활성, 6종 기존 경로 재사용, 32종 원천 정의·권리 보류. 기존 18문서/940행·137/137 자동검증 증거 유지, 이번 활성화로 자료 요청·DB 추가 저장·수용 판정 없음. 최초 실제 자동 실행 및 저장 readback은 미실시. 47+12 등록·완전 패리티 0/59, 2단계 371/587 핵심 57/73 운영수용 0 그대로. TEST/main/2.5/실발송·권한·결제·자격증명 변경 없음.

# 배치 39 · BEA PCE 두 지표 공식 원표/권리/실제 첫 저장 및 단일 경로 편입
- 2026-12-27 KST, 시작 HEAD [982eabd](https://github.com/whsmac/investlab-test-pages/commit/982eabd6f4cb7541473b2db9df3315efedec682d). [출처·권리·원표·범위·저장 판본 계약](./phase15-recurring-collection-20261227.md). BEA Table 2.8.4 monthly(2026-12-23 발표, 2017=100 SA) line 1 DPCERG/line 25 DPCCRG. 해당 기존 보관 후보 0, 신규 2문서 96행(각 48, 2022-12~2026-11, 전년비 계산 선행 12개월 포함) 기존 Supabase 개인 research_reference append만, exact JSONB readback 2/2. 기존 18문서/940행·1단계 자료 변경 0. 원천 전체 파일의 대상외 관측값 보존 없음. 공식 파일·이용권리 출처 및 기준일 위 계약. 최초 가용/실제 발표시각 미확인 null, PIT/model false.
- 기존 공통 [runner](../scripts/prepare-phase15-recurring.mjs), [BEA 원표 parser](../scripts/parse-phase15-bea-xlsx.py), [공통 보관판 projection](../src/market/phase15-official-gap.mjs) 및 동일 계정 읽기/기간·전년비·SA 전월비·3개월 연율 연결. BEA 표/기준연도, 계절조정, 공표일 또는 series 정의 변경 시 차단. 신규 정기수집 그룹 1개 추가(기존 단일 작업 내부), M2 기존 자동수집판 meta-only 연계 규칙 추가. 47+12 등록, 공용 5(+보조 금), 개인 조건부 12, 미연결 30. 공식 기존 6/정기 11/보류 30. 정식 패리티 0/59, 개인 계정 검증 13·실환경 59 보류, 2단계 371/587·핵심 57/73·운영수용 0. 실제 첫 자동 실행 별도 대기, 2.5/TEST/main/실발송/결제·계정·권한 변경 없음.
- 검증: Node 24.24.0 전체 138/138 실패 0, 실제 BEA 보강판 2개를 재조회 일치 원본으로 사용한 모의 계정 합성 DOM 1/1(현재값/원천/탭 이탈 해제). 실제 개인 계정·환경·트래커 대조 아님.

# 배치 40 · 정기 실행 지시 실제 갱신 및 별도 저장 증거
- 2026-12-27 KST, 시작 HEAD [6356eae](https://github.com/whsmac/investlab-test-pages/commit/6356eae08bcf5945b4fc2664ea641ecfd7ad0e12). 기존 활성 9종 작업을 BEA 포함 11종 및 원래 M2 판본 메타데이터 연계로 수정 성공, 최초 2026-12-28 07:30 KST 예정 유지. 추가 작업 0, 기존 별도 M2/CFTC 변경 0. 실제 자동 첫 실행 아직 미실시.
- [실대조 검토표](../tools/phase15-review-plan.mjs)에 실제 BEA 2문서/96행 정기 경로 첫 저장 readback 증거 독립 연결, 과거 9종/940행·기존 보관 5·표시 근거 8과 분리. 정식 354칸 미실시. 검토표 관련 테스트 신규 1 포함 9/9 통과(실패 0); 배치 39 전체 138/138 근거 재사용 및 신규 저장판 합성 DOM 1/1. 1.5 등록 47+12, 본인 조건부 12/공용 5/나머지 30, 정기 11/기존 6/보류 30. 실제 패리티 0/59, 계정 13/실환경 59 보류. 2단계 371/587 핵심 57/73 운영수용 0 그대로. 추가 DB 쓰기·원자료 재수집·배포/main/2.5/실발송/권한·결제·자격증명 변경 없음.
- 추가 공식 근거 확인: NY Fed 일반 Content 개인 저장/자동 접근 허용 확인, ON RRP·SRF 실제 트래커 정의(잔액/낙찰, 일내 복수 운용/시험 제외) 및 SOFR 별도 고지·면책/면책보상·DTCC 특수 조건 범위가 남아 3종 보류 유지. [2026-12-27 NY Fed 근거](./phase15-recurring-collection-20261227.md). 신규 요청 및 저장 0. 전체 신규 30 보류 항목은 사용자 포괄 승인 자체를 권리 허용으로 보지 않는다.
- 관련 원천 게이트/검토표/갱신 상태 24/24 추가 표적 검증 통과(실패 0). 다음은 실제 새 공표 뒤 11종 자동 실행/저장 readback과 기존 M2 메타데이터 연계 실증; 권리·정의 없는 나머지 30종 및 12개 별도 화면 원천/구성/자료는 보류. Hansuk의 근원 PPI 정확 제외 정의, ON RRP/SRF 정확 트래커 계산 정의, SOFR 특수 이용조건 개인 범위 및 나머지 트래커 실제 원천/기준선·약관 확인자료, 개인계정/실환경 대조 실행 시점 확인이 다음 수용 경계. 필요 없는 재승인 요청·반복 검증·대기 중 임의 수집 금지.

# 배치 41 · 자동수집 첫 실행 전 정정판 및 보관판 부분복원 경계 개선
- 2026-12-27 KST, 시작 HEAD [5227e0e](https://github.com/whsmac/investlab-test-pages/commit/5227e0ea44be3c8c42aeda3ac060ac820dd890a9). Hansuk 후속 지시: 현재 보류 30종·실계정/실환경 보류 유지, 보류 외 독립 작업만 진행. 현행 승인 경로에 대한 코드 점검에서 07:30 KST 실행(UTC 전날) 이후 새 판의 retrievedOn(KST)을 UTC 날짜와 비교하여 당일 09:00 KST까지 정상 판을 거부할 수 있는 경계, 미래 수집시각 미차단, 정정판이 이전 수집시각 null일 때 화면과 저장 runner의 계약 불일치, 과거 관측만 정정했을 때 마지막 성공시각 누락 가능성, 이후 읽기 실패 시 그 이전 성공한 추가판 전부를 버리고 초기판만 복원하는 문제를 확인.
- [보관판 projection](../src/market/phase15-official-gap.mjs): retrievedOn KST와 실제 UTC instant 분리, 미래 수집시각 차단, 기존 판 시간 미확인 허용 조건하의 공식 수정판 연결(실제 최초 BLS receipts 수집시각은 있음), 정정 대상·판본 유일성 및 공표일 전진·남는 supersedes 차단, 마지막 관측값 원천 시각과 마지막 확인된 수집시각 분리. 기존 BLS 2025-10 결측뿐 아니라 새 원천 결측의 실제 기준월 표시. 수치/기존 원판/저장 경로 변경 없음.
- [개인 통합 읽기](../src/market/phase15-private-archive.mjs): 동일 기존 owner/module/exact-key-in 읽기, 20개 단위, 검증된 앞선 정정판 연결 유지, 순서상 누락 이전 연속 판만 복원, 누락 이후 의존판 보류, 이질 소유자/오류/세션 취소 fail closed. 초기 NSA/SA 및 기존 보관 원판은 모두 요청/검증 필요. 실계정/기기·실데이터 실행 아님. 기존 SDK 사용 계약에 대해 [Supabase in](https://supabase.com/docs/reference/javascript/using-filters-in), [limit](https://supabase.com/docs/reference/javascript/limit), [changelog](https://supabase.com/changelog.md) 2026-12-27 확인, API/권한/DDL 추가 없음.
- 검증: [정정·복원 표적 신규 3건 포함 8/8](../tests/phase15-official-gap.test.mjs), [개인계정 mock+전체 화면 모의 9/9](../tests/phase15-private-archive.test.mjs), [기존 정기 runner 5/5](../tests/phase15-recurring.test.mjs) 통과, 실패 0. 기존 실제 2문서/96행·18문서/940행 readback 기록 유지 및 재수집/재검증 없음. 47+12 등록, 6 기존/11 신규 정기/30 보류, 개인 조건부 12, 실제 수용 0/59, 실제 계정 13/환경 59 보류. 2단계 371/587 핵심 57/73 운영수용 0 유지. DB/정기 일정/2.5/TEST/main/실발송/권한·결제·자격증명 변경 없음.

# 배치 42 · 실제 수집 근거의 지표별 갱신 상태 연결
- 2026-12-27 KST, 시작 HEAD [94c9b76](https://github.com/whsmac/investlab-test-pages/commit/94c9b76f6ea444bb2739a60d05675307f493112f). 기존 status projection은 마지막 그룹 이벤트 배열 순서와 날짜 비교에 의존하고, PCE 실제 readback 메타데이터가 있어도 개인 읽기 전 성공을 표시하지 않으며 부분 시리즈 결과를 구분하지 못했음. [정기 상태 모듈](../src/market/phase15-recurring-status.mjs)에서 확정된 기존 11종 그룹, 정확 시리즈, canonical 공식 출처 및 receipt 식별/해시/수량 metadata·실제 판 일치, KST/UTC 시간 경계, 시리즈별 성공/실패/동일판 확인 및 그룹 공통 장애 구분을 적용. [갱신 대장](../src/market/phase15-update-ledger.mjs)에 성공 전제 없는 지연/부분/충돌/정의변경 필터 및 안전한 사유 표시, 이전 성공 보존. 보류/오프라인 항목을 이벤트로 승격하지 않음. 원본·저장 키·수치·계정정보 화면 노출 없음.
- 기존 PCE 실제 2/2 readback 이벤트(2026-12-27, [기록](./phase15-recurring-collection-20261227.md))를 실제 갱신 근거로 표시, 본인 데이터 조회/최초 자동 실행 성공·실사용 수용으로 해석하지 않음. H.4.1 미공표 장애 4종 그대로. [지표별 상태/전체 모의 DOM](../tests/phase15-update-ledger.test.mjs) 13/13 통과(신규 2건, 실패 0). 데이터·출처·수집일정 신규 요청/쓰기/수정 없음. 6/11/30 유지, 47+12 등록·정식 0/59, 실제 계정 13/환경 59 보류. 2단계 371/587·핵심 57/73·운영수용 0 그대로. 실제 외부 발송/TEST/main/2.5/결제·권한·자격증명 변경 없음.

# 배치 43 · 정기수집 신규 저장 전 정확 기간·공표판 가드와 누락 검증
- 2026-12-27 KST, 시작 HEAD [ed94179](https://github.com/whsmac/investlab-test-pages/commit/ed9417902de7e278991358478184d697b472b7ea). 기존 runner는 inventory fingerprint만 대조하여 다른 기간의 history 결과를 잘못 전달할 경우 중복/수정판 검사가 누락될 가능성이 있었음. [runner](../scripts/prepare-phase15-recurring.mjs)의 정확 시리즈·기간·행수·행 해시를 조회에 포함하고, append 직전 기존 인벤토리/행집합 exact JSONB CAS까지 적용. [공식 PostgreSQL aggregate](https://www.postgresql.org/docs/17/functions-aggregate.html)·[transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html) 2026-12-27 기준 확인. 실제 DB/DDL/수집/쓰기 없음; SQL 문 생성·거부 조건의 로컬 시험이며 DB 실행 미실시.
- [BLS/Treasury parser](../scripts/parse-phase15-official-response.py): 정확 전체 월창, 원천이 명시한 X+dash null 보존, 월 행 자체 누락/중복 거부, 공표월 현재/미래 관측 runner 거부, Treasury 한 월 창/불완전 페이지 거부. [BLS API v1](https://www.bls.gov/developers/api_signature.htm)·[결측 처리](https://www.bls.gov/bls/bls-handling-of-missing-data.htm)·[Treasury XML](https://home.treasury.gov/treasury-daily-interest-rate-xml-feed) 2026-12-27 확인. [상태 모듈](../src/market/phase15-recurring-status.mjs)은 서로 다른 공표판의 복수 시리즈를 전체 성공으로 판정하지 않으며 동일 시각 releaseId 충돌 거부. 30종 보류 승격 없음.
- [신규 runner/원천 parser 표적 시험](../tests/phase15-recurring.test.mjs) 7/7, [갱신 상태](../tests/phase15-update-ledger.test.mjs) 13/13, 1.5 관련 전체 142/142 통과(2026-12-27 Node 24.24.0, 합성 자료, 실제 개인 계정/RLS·원천 자료·실행 환경 아님). 기존 6/신규 정기 11/보류 30, 47+12 등록/완전 패리티 0/59, 실제 계정 13/실환경 59 보류. 2단계 371/587 핵심 57/73 운영수용 0 유지. DB/기존 정기 일정/2.5/TEST/main/실발송/권한·결제·자격증명 변경 없음.
- 기존 [1단계 시장동향 회귀시험](../tests/market-trends-pilot.test.mjs) 5/5 추가 통과(실패 0); 이번 최종 전체 147/147. 기존 1단계 소스·데이터 변경 없음.

# 배치 44 · 자동작업 계약 반영 및 첫 실행 대기 경계
- 2026-12-27 KST, 시작 HEAD [3b96ed0](https://github.com/whsmac/investlab-test-pages/commit/3b96ed0ca081cee5d9eaa30b86faf794e650f7ff). 기존 "INVESTLAB 공식 지표 수집" 작업의 실행 지시 실제 갱신 및 응답 일치 확인. 활성 true, 최초 예정 2026-12-28 07:30 KST 그대로. 작업 신설/수집 즉시 실행/일정 변경 0. 배치 41~43 계약: exact history 행 전체, 지표·시리즈·기간·행수·행 해시 일치, append 직전 exact JSONB CAS와 독립 readback, 월 결측 구분, 시리즈별 공표판 event/receipt 기록. 기존 별도 M2/CFTC 일정 변경 없음(갱신 직전 활성 및 각각 12/30 08:30, 12/29 08:30 KST 확인). 실제 자동 첫 실행 및 새 판 검증은 미실시.
- 배치 41~43의 실제 코드 구현과 최종 147/147 모의·회귀 시험 기록 재사용(재시험 0). 이미 검증된 기존 1회 저장 18문서/940행 및 BEA 2문서/96행 재수집·재검증 없음. 47 지표(기존 6, 신규 정기 11, 권리/정의 보류 30)+12 섹션 등록, 개인 표시 조건부 12·공용 5, 완전 정식 패리티 0/59; 개인계정 13 및 실환경 59 보류. 2단계 371/587 핵심 57/73 운영수용 0 유지.
- 남은 수용 차단: 새 공식 공표 이후 첫 실제 자동작업/저장 readback·원래 M2 새 보관판 연계, 원천 권리/정의 및 트래커 기준선 실제 증거가 필요한 30종과 미확정 비지표 섹션, Hansuk 실제 개인계정/기기/트래커 대조 가능 시점. 현재 보류 유지 지시로 재승인·개인 검증 요청하지 않으며, 실제 공표가 없거나 기존에 결정된 외부 게이트만 남으면 불필요한 재수집·반복 모의 시험·임의 진척수치 추가 없이 대기. 2.5/TEST/main/실발송/결제·자격증명·권한 변경 없음.

# 배치 45 · 신규 정기수집 SQL의 실제 PostgreSQL 계획 검증 (쓰기/개인 자료 조회 없음)
- 2026-12-27 KST 시작 HEAD [628b668](https://github.com/whsmac/investlab-test-pages/commit/628b66849fd94d6db37e67f46a6ea9ec26ff6a0d). 자동수집 작업 확인: 활성 true, 실행 이력 0, 최초 예정 2026-12-28 07:30 KST. 새 공식 발표/수집을 시작하지 않음.
- 배치 43에서 변경한 history/append CAS/독립 readback SQL의 실제 PostgreSQL 문법·관계·연산자 확인을 위해 기존 승인 TEST 관리 연결에서 **EXPLAIN (ANALYZE FALSE, COSTS FALSE, FORMAT JSON)**만 사용. [PostgreSQL 공식 EXPLAIN 문서](https://www.postgresql.org/docs/current/sql-explain.html) 및 [Supabase changelog](https://supabase.com/changelog.md)·[Query Optimization](https://supabase.com/docs/guides/database/query-optimization) 2026-12-27 확인. 실제 실행/쓰기/관측 행 반환 없음; 기존 사용자 인증·RLS/실환경 시험이 아님.
- [runner](../scripts/prepare-phase15-recurring.mjs) 그대로 생성한 2개 조회 형태(2년물 named field projection, CPI NSA 일반 row projection), 합성 입력으로 생성한 신규 append CAS의 계획, 별도 exact_matches 조회 계획의 총 **4/4** JSON 계획 정상 반환·오류 0. INSERT는 문장의 계획(ModifyTable)만 확인하고 실행하지 않음. 합성 보관 해시/소유 토큰은 가짜이며 원천 증거가 아님. 실행계획 원문·합성 INSERT 문장·개인 정보/저장 값 GitHub 기록 0. 실제 신규 수집·serializable commit·readback 성공은 첫 새 공식 공표 이후 올바른 history와 실제 원천에서만 판정.
- 이번 실제 계획 검증으로 배치 43의 SQL 구문·스키마 호환성 사전 점검을 추가했으나 실행 동작/데이터 정확성/실사용 수용을 확대하지 않음. 이전 147/147 회귀 근거 재사용(재시험 0), 기존 저장 18문서/940행 및 BEA 2문서/96행 재수집·재검증 없음. 기존 6/신규 정기 11/보류 30, 47+12 등록, 완전 패리티 0/59, 실제 계정 13/환경 59 보류. 2단계 371/587 핵심 57/73 운영수용 0. 기존 자동수집 일정·DB·2.5·TEST 배포·main·실발송·권한/결제/자격증명 변경 없음.
- 현재 추가적인 독립 작업 차단은 실제 자동 실행 전이라는 시간 경계 및 보류된 권리·정의·실계정·실환경 확인. 추가 수집·반복 시험·임의 상태 변경 없이 대기.

# 배치 46 · 첫 실제 저장 이후 화면 연계 검증까지 자동 이어가기
- 2026-12-27 KST, 시작 HEAD [47edb35](https://github.com/whsmac/investlab-test-pages/commit/47edb356cd4c29e7b5f71b2083967f4855b53346). 기존 자동수집 작업 활성 true, 실행 이력 0, 최초 예정 2026-12-28 07:30 KST. 사용자의 계속 진행 지시에 따라 실제 새 저장판이 생긴 뒤 별도 채팅 요청 없이 후속 검증을 이어가도록 기존 단일 작업 실행 지시만 갱신, 저장된 prompt 일치 확인. 일정/대상/권한 변경 0, 새 작업 생성 0, 즉시 실행 0.
- 공식 신규 저장 성공/기존 M2 새 보관판 메타데이터 추가에만 후속 조건 활성. 이전 기록 보존, exact 신규 receipt/event·시리즈·판·시각·원천 일치, 기존 recurringStatusView의 시리즈별 표시(부분 성공 구분) 및 M2 m2ReceiptPlan 연결, 영향 있는 기존 로컬 시험 1회만 실행. 실제 검증 결과/미실시 사유를 저장 readback/자동 실행 결과와 별도 기록. 성공한 실제 DB 저장 증거는 화면 연결 실패에도 보존(중복 저장 금지); 실제 계정/실환경/권리 보류 및 전체 패리티 승격 금지. 신규 판 없으면 후속 시험/커밋 없음. [상세 실행 계약](./phase15-recurring-collection-20261227.md).
- 이번에는 실행 지시·기록 갱신만 실제 완료; 첫 예약 실행·신규 화면 연계 시험은 아직 미실시. 기존 147/147 및 EXPLAIN 4/4 근거 재사용. 기존 6/신규 정기 11/보류 30, 담당 47+12 등록, 실제 계정 13/실환경 59 보류, 패리티 0/59, 2단계 371/587/핵심 57/73/운영수용 0 유지. DB/실제 원천 요청·2.5·TEST·main·외부 발송·결제/권한/자격증명 변경 없음.

# 배치 47 · 첫 자동수집 이전 보류 30종 공식 원천·권리·정의 점검 및 실대조 준비
- 2026-12-27 KST, 시작 HEAD [cd9bd5f](https://github.com/whsmac/investlab-test-pages/commit/cd9bd5f397cdb3d47329c5b93b215d099a8444a9). Hansuk 추가 지시: 첫 자동수집 대기와 독립 작업(보류 30종 원천·권리·정의, 연결 준비, 실제 환경/계정 시험 준비) 실시; 보류 권리/정의 불확실 항목 수집 금지. 확정 b576ad7 설계·체크리스트 재대조. [30종 항목별 판단 근거](./phase15-held-source-review-20261227.md) 및 [정책용 비실행 메타데이터](../src/market/phase15-hold-source-review.mjs) 추가: 공식 방법론/약관 링크, 확인일, 후보 원천과 proxy 구분, 정의, 권리, 잔여 조건. 실제 트래커 동일 원천+정의+권리까지 확정된 신규 항목 0; 기존 30개 보류 전부 유지. 뉴욕연준 공식 FAQ/일별 SOFR 및 terms, BLS FD49104/FD49116와 WPU/WPS, Alternative.me 조건부 원천 후보, CME/SPDJI/Nasdaq/CDX/ICE/FINRA/Cboe/컨센서스 및 TrendForce 등의 공식 자료 확인; CNN 공식 페이지/약관 및 불명 수급·GPU 원천은 확인 불가로 명확 표기. 검색에 부수 제공된 관측값 사용/보존·API 수집·원표 다운로드 0. 수치/권리 오인 금지.
- [공통 수집 정책](../src/market/phase15-recurring-policy.mjs)의 현재 hold reason에 상세 검토 근거 연결, 실제 11종 gate/6종 기존 경로/보류 30 유지. PPI 두 pair는 식별/정의 후보로만 기록; assertRecurringRoute/추가 수집 가드 unchanged. 기존 등록 경계를 벗어나는 코드/collector/스케줄 없음. [실대조 검토표](../tools/phase15-review-plan.mjs)에 30종 원천 검토 및 12개 공통 사전 준비 체크(실계정·기기·자료 보호·판/기간·실패·원본 기준선) 연결; 기존 354칸 및 실수용 수치 미변경. 실제 계정/권리/환경을 대신하는 증거가 아님.
- 검증: 관련 runner/update-ledger/review-plan 31/31(신규 2), 최종 기존 1단계 포함 전체 149/149 통과(Node v24.24.0, 실패 0). 로컬 JSON 출력 59항목/6기준/354칸/출처 검토 30/준비 체크 12/수집 보류 30/개인계정 보류 13/실환경 보류 59. 기존 DB·원자료 재검증 없음. 47+12 등록, 6/11/30, 실제 패리티 0/59, 2단계 371/587 핵심 57/73 운영수용 0 유지. DB 쓰기, 새 작업/일정 변경, TEST 배포/main/2.5/실발송/자격증명·결제·권한 변경 없음.
- 다음: 근원 PPI 트래커 제외 정의·SA/NSA, RRP 잔액/낙찰·SRF 일내 합산/시험 여부, SOFR 특수권리, 가상자산 공포·탐욕 공급자, 나머지 원천/라이선스 및 실제 트래커·개인 계정 자료를 확인할 수 있을 때 해당 항목만 재개. 최초 자동작업 12/28 07:30 KST 대기(별개). 새 근거 없는 임의 수집·반복 검증 금지.

# 배치 48 · ETF 공식 보유판/브리핑 후보의 사전 연결 준비
- 2026-12-27 KST 시작 HEAD [6f46f7c](https://github.com/whsmac/investlab-test-pages/commit/6f46f7ce02de9fb5f1217b3e35360e856c2f644a). 4개 히트맵의 실제 운용사 공식 holdings 제공 형태 및 약관 문서 확인: [SPY/DIA State Street](https://www.ssga.com/us/en/footer/terms-and-conditions), [QQQ Invesco](https://www.invesco.com/us/en/resources/terms-of-use.html), [SOXX BlackRock](https://www.blackrock.com/corporate/compliance/terms-and-conditions). 펀드 실제 비중 vs 지수 구성/공표일·관측일 분리, 권리 확인 전 자동 저장·파생 표시 금지. [SEC N-PORT](https://www.sec.gov/data-research/sec-markets-data/form-n-port-data-sets)는 월별 보유 및 분기 공개 자료라 daily holdings 대체 금지. [Board RSS 후보](https://www.federalreserve.gov/feeds/feeds.htm), [disclaimer](https://www.federalreserve.gov/disclaimer.htm)와 브리핑 실제 범위 확인 필요 별도 기록. 공식 원표/CSV/ZIP/RSS/API 호출 0, 검색 결과 부수 관측값/종목/비중 수치 사용·보존 0.
- [ETF 4종 비실행 원천 후보](../tools/phase15-etf-source-review.mjs)와 [실대조 검토표](../tools/phase15-review-plan.mjs) 연결. 기존 30개 지표 보류와 독립적으로 4개 ETF source-review evidence 추가 (59 전체 동일; 실제 구성자료/일간 가격/권리 및 사용자 환경 미확정). 기존 ETF reader route/보관/수집 경로 변경 없음. [상세](./phase15-held-source-review-20261227.md). 표적 review-plan + ETF history 18/18 통과(신규 1, 실패 0), 배치 47 전체 149/149 기록 재사용(전체 재시험 없음). 로컬 검토표 30 지표·4 ETF 출처 검토, 12 준비 체크, 354 정식 미실시 칸. 2.5/DB/TEST/main/실발송/결제·자격증명·권한 변경 없음.
- 실제 트래커 구성/원천 데이터 권리, 원문 정의, 개인계정/환경 및 첫 공식 자동수집 결과 등 외부 조건 없이는 추가 연결·수용 불가. 6/11/30, 47+12 등록, 실제 패리티 0/59, 개인 계정 13/환경 59 보류, 2단계 371/587/핵심 57/73/운영수용 0 유지.
