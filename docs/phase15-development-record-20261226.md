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

# 배치 49 · 신규 보관판 append 이후 자동 화면 연계 시험의 고정 fixture 결함 제거
- 2026-12-27 KST, 시작 HEAD [7a3e215](https://github.com/whsmac/investlab-test-pages/commit/7a3e2151822a0f11f48bdeceda3c0eea34a8c402). 기존 단일 수집 작업 활성, 최초 12/28 07:30 KST 예정, 실제 실행 이력 0 확인. 다음 자동작업의 신규 보관판 추가 직후 사전 검증에서 기존 시험의 최초 보관 문서 개수·날짜·행 수 고정 의존성이 확인되었다. 원래 프로덕션 manifest를 변경하지 않고 별도 임시 복사본에 M2 1판(2027-01-26 합성) 및 PCE 1판(2027-01-29 합성) 메타데이터만 append하는 재현: 27건 중 7건 실패, 기존 데이터/실제 수집 장애 아님.
- [M2](../tests/phase15-private-m2.test.mjs), [개인 보관 통합 읽기](../tests/phase15-private-archive.test.mjs), [화면 모의 통합](../tests/phase15-application-integration.test.mjs), [실대조 검토표](../tests/phase15-review-plan.test.mjs)의 고정 초기판 시험 및 현재 manifest 기반 시험을 분리. 현재 정확 키 목록·개수, 추가판 미복원 시 기존 정상판의 부분 복원·최신 확인 금지, 소유자/module 및 등록 키만 조회, 탭 이탈 해제, 이전 실제 2문서/96행 근거 보존과 추가판 행 합계 구분. 통합 시험의 현재 시각은 모의 Date만 사용([Node v24 Test runner MockTimers 공식 문서](https://nodejs.org/download/docs/latest-v24.x/api/test.html#timersenableenableoptions), 확인 2026-12-27). 실제 reader·collector·수집 권한·판본 manifest·원천 데이터 및 DB 변경 0. 합성 추가판 자체는 GitHub에 기록하지 않았다.
- 검증: 실제 현재 HEAD의 기존 메타데이터 + 변경 시험 27/27 통과; 격리 복사본의 위 합성 append 27/27 통과. 이후 동일 격리 복사본에 Treasury 1판 및 CPI 1판 합성 메타데이터를 더해 B46 자동 후속시험 포함 관련 8개 파일 58/58 통과, 실패 0(Node v24.24.0). 합성 Treasury 시리즈 표기를 최초 잘못 넣어 runner가 정상 차단한 2건은 공식 정책의 TREASURY_NOMINAL로 fixture를 수정 후 재검증하였다. 모든 합성 manifest는 임시 파일로 폐기; 실제 저장/readback·자동 실행·실인증·실환경 증거 아님. 배치 47 전체 149/149 및 배치 48 18/18을 유지하되 전체 재시험 없음.
- 실제 신규 보관판 후속 시험의 불필요한 실패 방지 작업만 완료. 6 기존 경로/11 신규 정기/30 권리·정의 보류 및 47+12 등록·실제 패리티 0/59·실계정 13/실환경 59 보류 유지. 현시점 추가 독립 작업은 확인되지 않으며, 새 실제 공표/자동 실행 결과 또는 원천·권리·실대조 근거가 생길 때 재개. 2.5·TEST·main·실제 발송·권한·결제·자격증명 변경 없음.

# 배치 50 · 첫 정기 변경 없음 상태의 기존 1회 exact-readback 근거 연결
- 2026-12-27 KST 시작 HEAD [ebb77f0](https://github.com/whsmac/investlab-test-pages/commit/ebb77f0f5902268a5c8e572b1f07f62fb9757787). 공식 수집 task 활성·최초 12/28 07:30 KST, 실행 이력 0 확인. 정기수집 이전 1회 실제 9종·18문서 exact readback이 있음에도 기존 정기 receipt 없을 때 최초 정확 `duplicate`를 근거 미확인으로 표시하는 결함 발견. 합성 event를 사용한 시험에서 실제 재현(기대 일부 확인, 기존 결과 근거 미확인).
- [상태 투영](../src/market/phase15-recurring-status.mjs): 같은 itemId/variant·series·기존 정확 보강 키/해시·공식 원천·readback 날짜(2026-12-27) 이후의 확인 event + 변경 없음 사유 대조. 기존 정기 receipt는 event 이전 것만 근거로 허용(시각 미확인은 앞선 날짜). 원래 1회 기록으로 자동 성공·신규 receipt·신규 저장시각을 합성하지 않음; 동일 판 정기 success 및 부분 시리즈/충돌/보류 가드 유지. 실제 1회 readback 증거 [배치 35](./phase15-official-gap-intake-20261227.md) 재사용, 실제 DB/자료 조회·쓰기·원천 요청·예약 변경 없음.
- [표적 시험](../tests/phase15-update-ledger.test.mjs) 전체 14/14 및 [합성 DOM 통합](../tests/phase15-application-integration.test.mjs) 1/1 통과. 신규 합성 시험은 9종 정확 이전 저장 근거, NSA/SA 일부·전체, 그룹만/잘못된 사유/증거 없는 성공/같은 날/타 지표/보류/BEA receipt 부재 및 비공개 키 미노출 검사. 실제 실행·실계정·실환경 증거 아님. 전체 재시험 없음.
- 현재 6 기존/11 신규 정기/30 출처 권리·정의 보류, 47+12 등록, 실제 패리티 0/59, 실계정 13·실환경 59 보류 유지. 최초 자동 실행 이후 실제 새 판 확인 및 검증 재개. 2.5/TEST/main/실발송/결제·자격증명·권한 변경 없음.

# 배치 51 · Hansuk 개입 결정표 및 기존 원장 관심목록 경로 사전확인
- 2026-12-27 KST 시작 HEAD [87d3117](https://github.com/whsmac/investlab-test-pages/commit/87d31171479f583174f6109dada4082597541975). [Hansuk 결정표](./phase15-hansuk-decisions-20261227.md) D01~08 작성: 5개 근접 원천 정의/권리, 기존 관심목록 재사용, 공식 연준 브리핑 범위, 실제 계정·환경 검증 선택과 나머지 25개/별도 12개 자료 필요사항. 원래 설계 재요청·포괄 승인 반복 없음. 기존 30 보류 해제 0. 신규 source 수집/권한 확대 없음.
- 현재 개발 브랜치 기존 1단계 코드에서 `db.watchlist`가 `investlab_pilot_ledger_documents` 본인 원장 payload의 단일 저장 경로에 포함되고 기존 가상거래가 동일 원장 본인 조회를 사용하는 코드 근거 확인. [D06 상세 및 정확 링크](./phase15-hansuk-decisions-20261227.md#d06-기존-1단계-관심목록-경로의-코드-확인새로운-사전-근거). 공식 Supabase JSON select 지원 확인(공식 문서·확인일 위 기록). 단일 목록 재사용·조회 전용·기존 관리 화면 편집 후보. main 파일 조회 404로 운영 배포/실제 DB/RLS 확인 안 됨; 실제 사용자/개인값 조회 및 저장, 코드 연결/권한/DDL 변경 안 함. D06 결정 및 D08 검증 별개.
- 구현 차수만 늘리지 않도록 이번은 결정 및 신규 코드 근거 정리만 수행; 시험·수집·자동 작업 일정 변경 없음. 등록 47+12, 6/11/30, 실제 수용 0/59, 실계정 13·실환경 59 보류 유지. 2.5/TEST/main/실제 발송/결제·자격증명·권한 변경 없음.


# 배치 52 · Hansuk D01~D07 승인 / D01 실제 보강 및 D06 단일 원장 조회
- 2026-12-27 KST 시작 HEAD [9e4bf5a](https://github.com/whsmac/investlab-test-pages/commit/9e4bf5a77bf3408100334b21c5a82fdc26b61ec7). Hansuk D01~D07 권장안 승인, 정의 다른 공식 지표 별도 대안, 권리 불명 및 D08 보류. D01 FD49104만 공식 대안; FD49116과 다른 지표 병합 금지.
- D01 [BLS 정의](https://www.bls.gov/ppi/final-demand-intermediate-demand-indexes.htm), [공식 API 계약](https://www.bls.gov/developers/api_signature.htm), [이용조건](https://www.bls.gov/developers/termsOfService.htm), [2026-11 PPI 발표](https://www.bls.gov/news.release/ppi.htm) 확인 2026-12-27. 단일 BLS POST, WPUFD49104·WPSFD49104 두 계열만 요청; 기존 본인 보관 일치 후보 0, 이력 보호/정확 빈 inventory 확인. NSA 2022-11~2026-11 49개월(전년비 선행 포함), SA 2023-08~2026-11 40개월(3개월 산식 선행 포함)만 신규 저장; 수집시각 UTC 2026-12-27T06:27:49.223Z, 발표일 2026-12-15, 총 89행 원천 명시 결측 0. 기존 append-only 개인 연구 저장소에 CAS INSERT 각 1 및 exact JSONB 재조회 각각 1. receipt/event 메타데이터만 GitHub; 원값/개인 식별자/원응답/SQL 비공개. headline 기존 자료 재수집 안 함. 트래커 동일 정의 전제 금지, 원래 패리티 미판정. 이후 공식 PPI 동일 요청에 4계열 포함 예정.
- D06 기존 원장/개인 연구 테이블 RLS 및 FORCE RLS, anon SELECT 금지, authenticated SELECT, 본인 user_id 및 활성 회원 정책 존재 카탈로그로 확인. 실제 계정/개인행 조회 없음. 기존 통합원장 payload의 watchlist JSON 필드만 본인 인증 + 사용자 필터 + 반환 owner 검증 + 인증 재확인 후 표시. 기존 시세 재사용, 원장 관리 링크, 화면 편집/새 저장/권한 변경 없음; 세션/탭 이탈 해제, 오프라인 VIX/VXN 제외 명시. 기존 임시 목록 UI 비활성(기존 코드는 보존).
- 회귀 Node 150/150 완료, 실패 0(합성 자료/DOM); 실제 D08은 수행하지 않음. 47+12 등록, 6 재사용/12 정기/29 보류, 실제 패리티 0/59, 실계정 14·실환경 59 보류. D02~D05/D07 후속 배치 준비 중. 2.5/TEST/main/실발송/결제·자격증명·권한 변경 없음.

# 배치 53 · D05 Alternative.me 대안 실제 저장 / NY Fed 시험 운용 게이트
- 시작 HEAD [5ffb26d](https://github.com/whsmac/investlab-test-pages/commit/5ffb26d7c27aec586bf138990cae9aba04c894bd). D01 완료 후 12개로 기존 예약 prompt 갱신, 최초 12/28 07:30 KST 유지 및 실행 0.
- D05 [공식 API 및 이용조건](https://alternative.me/crypto/fear-and-greed-index/) 2026-12-27 확인: 출처를 값 인접 표기, 사칭 금지. Bitcoin sentiment 공식 대안(0~100점·UTC 원천 timestamp·원천 classification), CNN/CMC 및 트래커 동일 공급자로 처리 금지. 기존 본인 연구 저장 후보 및 정확 보호 이력 0. [단일 source](https://api.alternative.me/fng/?limit=1097) 응답에서 2023-12-27~2026-12-27 실제 1,096일, 원천 2024-10-26 관측일 공백 1일. 조회시각 2026-12-27T06:36:25.788Z. 공표시각 미확인 null, UTC observation timestamp 보존, missing day 차트 단절·보간 금지. 공통 CAS runner/저장소 사용 1건 INSERT, 독립 exact readback 1. 원본/식별자/실값 미기록. 기존 가격 수집기 재사용 원칙 유지. 향후 새 UTC 날짜의 정확 신규 관측만 기존 예약에서 확인, 과거 공백·정의 충돌 자동 수정 금지.
- D02/D03 [NY Fed 공식 API OpenAPI YAML](https://markets.newyorkfed.org/static/docs/markets-api.yml) 및 [운용 결과 안내](https://www.newyorkfed.org/markets/desk-operations/reverse-repo) 확인 2026-12-27. 결과에는 소액 시험 거래 포함; operationId, operationDate, settlementDate, maturityDate, totalAmtAccepted, details/note, search term=overnight 및 securityType=srf 확인. 정규/시험의 완전 판별 필드가 명세에 없음. note 빈 값으로 정규 추정 금지; regular-only 계약 확인까지 D02/D03 보류, 실제 운용 원자료 조회/저장 안 함. D04 별도 reference-rate 약관/DTCC 면책·면책보상 불확실 보류. D02/D03 트래커 정의 불일치만으로는 이제 보류 사유 아님.
- Node 회귀 151/151(합성/로컬) 통과, 실제 계정 계층 미실행. 47+12 등록, 6 기존/13 정기/28 보류, 실제 패리티 0/59, 실계정 15·실환경 59 보류. D07 공식 Board RSS·저작권 확인 및 최신 원문 후보 사전 검토 진행 중. TEST/main/2.5/실발송/결제·권한 변경 없음.

# 배치 54 · D07 연준 공식 원문 기반 개인 브리핑
- 2026-12-27 KST 시작 HEAD [7385506](https://github.com/whsmac/investlab-test-pages/commit/73855061f3084ae93c6f97e0e4e3c60af65d0f1c). D05 기존 예약에 13개 정기 경로 연결, 최초 12/28 07:30 KST 유지.
- D07 [Board 공식 RSS](https://www.federalreserve.gov/feeds/feeds.htm), [저작권/비Board 예외](https://www.federalreserve.gov/disclaimer.htm) 확인 2026-12-27. 공식 monetary policy 및 speeches RSS 각 15 metadata items 읽기/검증(정책 최신 12/09, 연설 최신 12/18); 제목과 발표일은 원문 대체 금지. 정규 정책관련 원문만 선택, 외부저작물·이미지·링크 원자료 사용 금지, Board 발언자 견해와 위원회 결정/과거 회의 구분.
- 기존 FOMC 정책 표본 7건에서 기존 정책 발표값·원문 링크를 재사용; 원래 FOMC 데이터 재수집/새 저장 안 함. 기존 research_reference 브리핑 후보 0, 두 정확 sourceUrl/releaseUrl inventory 0. [보먼 2026-12-16 정책 연설](https://www.federalreserve.gov/newsevents/speech/bowman20261216a.htm), [11/18 공개 10/27~28 FOMC 의사록](https://www.federalreserve.gov/monetarypolicy/fomcminutes20261028.htm) 및 [공개 보도자료](https://www.federalreserve.gov/newsevents/pressreleases/monetary20261118a.htm) 원문 검토 후 한국어 설명 요약 2건(원문 링크·공식 RSS 발표시각·검토시각 2026-12-27T06:41:16.857Z·판본 SHA·개인 연구 범위)을 기존 append-only 저장소에 각각 1 INSERT 및 별도 exact readback 1 확인. 요약/개인값/owner/SQL GitHub 금지, 메타데이터 receipt만.
- 본인 명시 인증 뒤 정확 문서 키/owner/판본 해시, 인증 재확인, 이탈 해제; 실제 계정 테스트 미실행. 화면에는 기존 금리 표본과 선택 정책 브리핑 구분 및 출처 인접, 개인 자료 요약 표시, 실제 발송 없음. 브리핑 상태에서 선택 자료 2판 저장 근거와 개인 실제 읽기 별도. 다른 원문/역사 브리핑 전체 범위, 12/09 SEP 등 기존 단계2에 확보 가능성 있는 원문은 동일 경로 확인 후만 연결; 최신 12/18 일반 연설 제목으로 정책 관련성 추정 금지.
- [RSS 파서](../scripts/parse-phase15-board-rss.py) 실제 공식 endpoint 두 응답의 형태 확인; [동일 저장 계약](../scripts/prepare-phase15-fed-briefing.mjs) source URL 사전 inventory, SERIALIZABLE/CAS 및 정확 일치, URL 중복 시 재작성 금지. 신규 자료가 발생한 때에만 기존 예약에 추가 연결 가능. Node 153/153 통과(합성/로컬; 실제 D08 계정·기기 검증 아님). 47+12 등록, 6 재사용/13 정기/28 지표 보류, 실제 패리티 0/59, 실계정 16(14 지표+관심종목+브리핑)·실환경 59 보류, D07 일부 구현. D01/D05/D06 진행 가능 범위 연결, D02~D04 보류 명시. 2.5/TEST/main/실제 발송/결제·자격증명·권한 변경 없음.

# 배치 55 · 자동수집 계약 최종 연결 및 이후 판본 증가 회귀 가드
- 시작 HEAD [9600674](https://github.com/whsmac/investlab-test-pages/commit/9600674812ab807e28e67260bec642aade73c663). 기존 예약 task 동일 ID에 D07 공식 Board RSS 신규 정책 원문 검토/기존 원천 우선/CAS 개인 보관 계약 추가, 13 정기 지표 및 D07 브리핑, 첫 2026-12-28 07:30 KST 유지·활성·실행 0. 새 예약/실제 실행 없음.
- D02/D03 [NY Fed 운용 정책 아카이브](https://www.newyorkfed.org/markets/op_policies.html), [2026-05-06 시험 운용 고지](https://www.newyorkfed.org/markets/opolicy/operating_policy_260506), [2026-02-11 forward-start repo 시험 고지](https://www.newyorkfed.org/markets/opolicy/operating_policy_260211) 확인 2026-12-27. 일부 시험의 날짜·시간·결제·만기 규칙이 공식 고지에 존재하나 3년 전체 시험 공지 완전성·실제 API 운용 ID/정규 동일일 복수 운용 식별 및 예외 완전 대응은 미검증. 규칙을 임의 추정해 금액 수집하지 않음. 후속 작업은 시험 공지 전수·실제 정규 원천 분리 증거 확인; 권리 불확실 SOFR 보류 유지.
- 미래 공식 신규 receipt 추가 시 초기 D01/D07 저장 건수 고정시험이 새 판을 오류로 처리하지 않도록 12/27 초기 intake의 정확 일시/발표일만 분리 검사. 표적 회귀 23/23, 실패 0, 기존 단일 전체 회귀 153/153 유지. 수집 원문/DB 재조회 없음. D08 및 2.5/TEST/main/실발송 금지 유지.

# 배치 56 · NY Fed 시험 공지 판별 사전검증 / D07 정책금리 단일 보관 재사용
- 2026-12-27 KST 시작 HEAD [c82c124](https://github.com/whsmac/investlab-test-pages/commit/c82c124290c674453367f0f8dda2165bed51627d). D02/D03 [Repo/RRP 전용 공식 공지 아카이브](https://www.newyorkfed.org/markets/rrp_op_policies.html)의 2023-12-27~2026-12-27 범위 내 공지 12건, 계획 시험 운용 17건(2024 4건·2025 9건·2026 4건, Repo 11/RRP 6)을 공지 원문별 확인. [사전 판별 메타데이터](../src/market/phase15-nyfed-exercise-preflight.mjs)에 각 공지 URL·공지일·운용일·유형·결제일·만기일·종료시각(ET)만 고정 기록. [2025-02-20 고지](https://www.newyorkfed.org/markets/opolicy/operating_policy_250220)의 오전 08:30 시험, [2026-10-13 고지](https://www.newyorkfed.org/markets/opolicy/operating_policy_261013)의 forward-start term, 동일일 양 유형 등 반례 반영. 공식 API 명세의 메타데이터만 비교; 일치 시 계획 시험 후보, 같은 날 불일치 시 모호, 날짜 불일치 시 미분류(정규 추정 금지). 공지는 실제 실시/낙찰 증거가 아니고 전체 시험 실제 ID·공지 외 예외·정규 복수 운용/담보 중복 미검증이므로 수집 게이트 계속 차단. 실제 원천 결과·금액/API 조회·Supabase 저장 0.
- D07 브리핑에서 인증 후 기존 공통 archive로 검증·복원한 목표금리까지 오래된 공개 표본만 사용하던 연결 문제를 발견. [브리핑](../src/ui/phase15-fed-briefing-ui.mjs) 및 [화면](../src/ui/phase15-market-trends.mjs)을 동일 privateItems에서 읽도록 변경. 효력일/마지막 복원 변경일·부분 복원·수집시각 확인 가능 여부·공식 원천을 표시하고 최신 상태 단정 금지. 공개 상태/탭 해제 시 기존 선별 공개 표본을 사용하며, 별도 query, 신규 보관본, 실제 인증 없음.
- [사전 판별/보류/정기수집 표적 시험](../tests/phase15-nyfed-exercise-preflight.test.mjs) 등 23/23, [브리핑](../tests/phase15-fed-briefing.test.mjs) 및 합성 DOM 연계 4/4 통과(27/27, 실패 0). 기존 B54 전체 153/153 및 B55 표적 증거 유지, 전체 반복 시험 생략. 계획 공지에 대한 사전 판별 코드 완료이지 실제 수집/실계정/환경 수용 아님.
- 47+12 등록, 6 기존 경로/13 정기/28 지표 보류, 실제 패리티 0/59, 16 실계정/59 실환경 보류 유지. 자동작업 첫 12/28 07:30 KST 유지(실행하지 않음); 2.5/TEST/main/실제 발송/자격증명·결제·권한 변경 없음. D07 SEP 기존 보관본의 정확 원문 식별 및 재사용 가능 여부 추가 확인 대상.

# 배치 57 · D07 기존 SEP 보관판 연결 / 중첩 원천 중복 방지
- 2026-12-27 KST 시작 HEAD [493d318](https://github.com/whsmac/investlab-test-pages/commit/493d318ff3953b2319f05c65b08684ee401e72f5). [2026-12-09 공식 SEP Table 1](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20261209.htm), [공식 보도자료](https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209b.htm), [원 PDF](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20261209.pdf) 확인 2026-12-27. 참가자 전망 중앙값·2026~2029/장기 및 직전 9월 전망, 실제 실적/위원회 결정과 구분. 신규 원표 파일/API 확보 및 값 재수집 금지.
- 기존 승인된 단일 private research_reference 저장소 대상 제한된 메타데이터 SQL 조회: 3개 공식 URL 후보 정확 일치 1문서, 최상위 sourceUrl은 없음(기존 release.sourceUrl 및 release.pdfUrl), revision 1, format INVESTLAB_OFFICIAL_SEP_TABLE1_V1, 2026-12-09T19:00:00Z 공식 발표, 5 metric × 2 vintage × 15 cells=150개 셀(10행), 형태 위반 0, PDF 및 정규 순서 행 SHA-256 확인. [보관판 계약](../src/market/phase15-sep-reuse.mjs)에 공적 출처 메타데이터와 판본 검증 해시만 기록, 원표 실제 값·owner·원자료 및 SQL 조회 결과 원문 비공개. 실제 사용자 인증/화면 검증 아님. 기존 문서 UPDATE/INSERT/DELETE/DDL 0.
- [D07 reader](../src/market/phase15-fed-briefing.mjs)의 기존 사용자 동의·동일 소유자/모듈/정확 key 제한 조회에 SEP 보관 키를 추가(기존 브리핑 요청 안에서). 판/출처/행 SHA-256 및 인증 재확인, 실제 개인 조회 후에만 [브리핑 UI](../src/ui/phase15-fed-briefing-ui.mjs)에 기존 Table 1 현재/직전 중앙값 비교·공식 PDF 링크·미확인 최초 가용시각, 근원 PCE 장기 공란 유지. SEP 미복원·검증실패가 이미 확인된 기존 선택 요약을 없애지는 않음. 이탈 해제. 2.5 예측화면/모델 기능 신규 구현 아님.
- [브리핑 저장 runner](../scripts/prepare-phase15-fed-briefing.mjs)의 최상위 URL만 비교하던 기존 중복 gate를 중첩된 정확 JSON 문자열 토큰 및 확인된 12/09 SEP 3 URL 동치 후보로 강화. [PostgreSQL JSON 함수 공식 문서](https://www.postgresql.org/docs/current/functions-json.html) 확인 2026-12-27. 실제 기존 저장소의 SQL 읽기 전용 aggregate 검사 결과 보호 true/기존 일치 1; 재저장 차단. 향후 신규 SEP의 PDF/HTML/보도자료 동치 여부는 공식 자료 확인 및 기존 보관 먼저 확인(불명 시 hold). 실제 자동 예약 첫 실행/자료 재수집/쓰기 없음.
- B56+B57 전체 기존 Node 회귀 162/162 통과, 실패 0(합성/로컬; 기존 전체 시험 결과 갱신). SEP 표적 합성 계약·누락/변조/타 owner·읽기 전용 단일 query·표시/이탈 해제 시험 포함. 실제 실계정·트래커·실기기 대조 미실시 및 완전 수용 0/59 유지. 47+12 등록, 6 기존/13 정기/28 지표 보류, 16 개인계정/59 실환경 보류. D02/D03 정규·시험 실제 ID/예외 판별과 D04 특수 권리, 민간 원천 권리·정의 보류 유지. 2.5/TEST/main/실제 발송/결제·자격증명·권한 변경 없음.

# 배치 58 · D07 부분 복원과 자동 RSS 실행 상태 사전 연결
- 2026-12-27 KST 시작 HEAD [8f6b1a8](https://github.com/whsmac/investlab-test-pages/commit/8f6b1a86f37aae658ee391ed886194ce82277ac7). B57 이후 코드 확인에서 Board 요약 한 건의 누락/원천 해시 불일치가 나머지 검증된 Board 요약 및 SEP 표시까지 막고, 향후 RSS 수집 실패가 이전 저장 receipt 성공에 가려질 수 있음을 확인.
- [D07 reader](../src/market/phase15-fed-briefing.mjs)는 기존 인증·동일 owner 및 module·정확 키 조회 계약 내에서 요약판을 각각 검증/정렬, 정상 요약과 기존 SEP를 개별 복원하고 복원 건수와 부분 실패 상태 표시. 타 owner/module 또는 인증 변화/조회 오류는 전체 차단, 해제·이탈 시 전부 제거. [SEP](../src/market/phase15-sep-reuse.mjs) 확인된 판본 해시 및 [갱신 상태](../src/market/phase15-update-ledger.mjs)의 SEP-only 부분 자료 기준일/원천 발표일·확인된 판 표시(실제 수집시각은 미확인 null). [UI](../src/ui/phase15-fed-briefing-ui.mjs) 및 [시장 동향](../src/ui/phase15-market-trends.mjs) 연동.
- 기존 공통 RECURRING_EVENTS의 D07 두 feed별 `board-brief` 이벤트 계약과 [상태 투영](../src/market/phase15-board-briefing-status.mjs) 구현: 최신 실제 확인일 정책 RSS/연설 RSS 분리, 동일 feed·KST 날짜·실제 정확 readback receipt 필요, 검토 완료/신규 적격 대상 없음·부분 확인·실패·지연·정의/권리 확인 보류·상충 구분, 이전 성공시각 보존. [기존 단일 예약 실행 계약 추가](./phase15-recurring-collection-20261227.md#배치-58-d07-공식-rss-실행-상태-계약-2026-12-27). 실제 실행/새 공표/이벤트·원천 요청 및 DB 쓰기 0, 스케줄 추가·변경 없음.
- 관련 reader/UI 합성 DOM·상태 ledger 시험 **21/21 통과**, 실패 0(신규 상태 2 테스트 및 기존 reader 테스트 추가 반례). B56~57 전체 162/162 기록 재사용(전체 반복 시험 없음). 실제 D08 인증/기기/트래커 대조 증거 아님.
- 등록 47+12, 6 기존/13 정기/28 지표 보류, 실제 패리티 0/59, 개인계정 16/실환경 59 보류 유지. 기존 예약 최초 12/28 07:30 KST. D02/03 시험·정규 ID/예외, D04 특수조건 및 기타 권리/정의 미확인 항목 수집 금지. 2.5·TEST·main·실발송·결제·자격증명·권한 변경 없음.

# 배치 59 · Hansuk 후속 결정 / 뉴욕연준 SOFR 직접 원천 실제 연결
- 시작 HEAD [67f454c](https://github.com/whsmac/investlab-test-pages/commit/67f454c74a6d9b791654ac44f6d721cdf67bef49). 2026-12-27 Hansuk 지시: 형님 방식, 동일 공식 출처/기준일 우선, 보도·추정은 출처 링크/기준일과 추정·보도 표시, 기존 개인 연구·Supabase·공유 금지·재사용. 제3자 권리 미확인/정의 불확실 보류 유지.
- [NY Fed 일반 및 reference rate 이용조건](https://www.newyorkfed.org/privacy/termsofuse.html), [SOFR 정의/페이지](https://www.newyorkfed.org/markets/reference-rates/sofr/), [공표/정정 기준](https://www.newyorkfed.org/markets/reference-rates/additional-information-about-reference-rates), [공식 API](https://markets.newyorkfed.org/static/docs/markets-api.yml) 2026-12-27 확인. 뉴욕연준이 공표한 SOFR 금리만(기초 DTCC 거래 자료 제외), 개인 연구 범위에서 출처·비제휴·비보증·DTCC 표준 고지 내장. FRED 접근 약관의 API/MCP 통한 DB/아카이브 저장 제한([FRED Terms](https://fred.stlouisfed.org/legal/terms/)) 때문에 원 제공기관 직접 연결; M2는 동일 Board H.6 기존 보관 및 경로를 재사용, 재수집 0.
- 기존 private research_reference 보호 및 정확 이력 후보 SOFR 0 확인. [공식 원천 단일 응답](https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate) 2026-12-27T09:34:30.374Z 수집, 2023-12-27~2026-12-23 746개 실제 effectiveDate, 원천 null 0, 동일 기준일 중복 0. 공표일·시각/최초 가용 별도 미확인 null, 기준일/조회 시각만 확정. 달력 완전성 또는 12/24 이후 공표 여부 추정 금지. 명세 percent vs 실제 응답 percentRate 필드 차이: production 정확 percentRate 수용; 둘 동시 존재/변경, 불명 footnote/정정 플래그 거부. 정정 Y만 이후 원판 불변 supersedes 가능.
- 기존 공통 CAS runner와 research_reference 단일 저장 경로 사용: INSERT 1, 독립 exact payload readback 1 (2026-12-27T09:37:19.995Z); 원천 바이트 SHA256 da446da5edd6bd76048c9c9bd3e3b15b77ac4ebf4f42ca2febf74b7d7f08e11d, 정규화 rows SHA256 c739ae2a39c62c309d0c67bc2e22dfedaf502a4d88c0f81786df287391bbd9a0. 실제 값/계정은 GitHub에 기록하지 않음. 실제 인증 RLS 미검증, 같은 날 재수집 금지. 개인 읽기/업데이트 대장/검토표/공표일 기반 실행 계약 연결. 현 상태 6 재사용/14 정기 경로/27 보류, 47+12 등록, 실계정 17 및 실환경 59·완전 패리티 0/59 유지.
- ON RRP/SRF: [FRED RRPONTSYD](https://fred.stlouisfed.org/series/RRPONTSYD), [FRED RPONTSYD](https://fred.stlouisfed.org/series/RPONTSYD), [NY Fed 원천](https://www.newyorkfed.org/markets/desk-operations/reverse-repo) 2026-12-27 재확인. FRED는 Treasury-only 집계 계열이고 정규/시험·잔액/낙찰액 또는 SRF 담보범위 전체와 동일성 미확인; 직접 source 업무일/정규운용 판별 불확실 유지. ICE/FRED HY, FINRA 저장 자동화 권리 제한 재승인만으로 해제하지 않음.
- 보도/추정: 원 출처의 공개 페이지 존재와 자동 수집/보관 권리 별개. [TrendForce 이용조건](https://www.trendforce.com/about/terms), [공개 보도 예시](https://www.trendforce.com/presscenter/news/20260930-13258.html) (확인 2026-12-27). 보도·추정 자료를 원저작권 제한의 우회 경로로 사용하지 않음. 권리·정의 확인 전 실제 수치 저장 금지. 기존 시장 요약(지수 기반) 및 Board 브리핑 재사용, 보도/추정의 별도 타입/출처/기준일 원칙 유지.
- 첫 예약 2026-12-28 07:30 KST(기존 배치 55 기록), SOFR 소스 일정 계약 추가; 예약의 신규 SOFR 포함 여부와 실제 자동 실행 결과는 미확인. 정식 수용/D08/2.5/TEST/main/실제 발송/권한 변경 없음.

- 전체 Node 회귀 165/165 통과, 실패 0 (합성/기존 회귀); 실제 계정/환경 실행 없음.

# 배치 60 · 웹 보도/추정 출처 사전 계약 및 제한 확인
- 시작 HEAD [1909903](https://github.com/whsmac/investlab-test-pages/commit/190990368b964414a5bcb4368c8b029b270f21c9). Hansuk의 보도·추정 허용을 기존 snapshot/section/contract append-only 검증에 공통 선택형 report provenance로 반영. 보도값/추정값/전망값 명시적 분리, 원 제공자, 정확 보도/발표일과 관측 기준일 별도, 원천 URL/권리 URL/정의/수집시각/판본 유지. 실제 개인 연구/자동수집/저장/표시 허용 원천별 명시 증거, 확인일 및 유효기한과 승인된 단일 경로 모두 일치해야 수용. 원천이 payload에 자체 기재한 승인만으로 허용 금지, 실 운영 허용 목록은 비어 있음. 기존 공식 관측은 변경하지 않으며 신규 reader/DB/table/공개 path 생성하지 않음. 승인된 섹션·계약판 보도 성격과 출처/발표일 표기 준비, scalar는 저장 전 검증만 준비(실 원천 및 기존 공통 private reader 연결 미완료). 복수 셀 가격 밴드/실적·전망 구분 기존 계약 유지; 원문 재생산 권리도 별도 허용 필요.
- [FINRA 공식 Margin Statistics](https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics) / [Terms](https://www.finra.org/terms-of-use) 2026-12-27 확인: 고객 margin 계좌 차변 잔액(결제일 기준 월말 마지막 영업일, USD 백만), 월 참조일 다음 달 제3주 통상 공표, 외부 data feed 없음; 별도 허용 없는 DB 구축/자동 추출/SW·AI 제한. 숫자 수집·저장/대체 0. NY Fed [Repo Operations](https://www.newyorkfed.org/markets/desk-operations/repo)는 시험 운용 포함 명시; 정규/시험 완전 구분 미확인 유지. [TrendForce Terms](https://www.trendforce.com/about/terms) 및 FRED Terms 링크를 보류 원천 메타데이터에 보강. ICE HY·FINRA·VIX/VXN 제약 유지, 보도형 자료 권리 우회 금지.
- 합성/기존 전체 Node 회귀 168/168 통과, 실패 0. 실제 보도/추정 수치 수집/쓰기 0. 배치 59 저장 746행 그대로, 전체 6 기존/14 정기 경로/27 보류, 실계정 17·실환경 59·실수용 0/59. 기존 12/28 07:30 예약 조회 호출은 성공 응답만 반환하고 task 세부 정보/ID 미반환, 변경·신규 생성·실행하지 않음. SOFR 정기 실행 계약은 GitHub 반영됐으나 예약 prompt 변경/활성 포함 검증 미완료. 현재 확인된 조건에서 추가 원천 활성화는 신뢰할 수 있는 정의/라이선스 또는 실제 예약 결과 필요. 금지 범위 변경 없음.

# 배치 61 · Hansuk 정정 / NY Fed 일별 ON RRP·Repo 낙찰액 공식 대안 실저장
- 시작 HEAD [bc5a7f2](https://github.com/whsmac/investlab-test-pages/commit/bc5a7f24ba9da322d22b8753eb714d4135cf7e2f). 2026-12-27 Hansuk 정정: 형님 원천 우선 보류 해소, 값을 기준일·출처 및 추정/보도 성격과 함께 개인 저장. 이미 명시적 제한된 출처의 자동 추출/DB 권리 우회 및 기존 VIX/VXN 오프라인 범위 확대는 하지 않음. 2.5/TEST/main/발송·권한/결제 불변.
- [뉴욕연준 이용조건](https://www.newyorkfed.org/privacy/termsofuse.html), [Repo 운용 결과](https://www.newyorkfed.org/markets/desk-operations/repo), [Reverse Repo](https://www.newyorkfed.org/markets/desk-operations/reverse-repo), [ON RRP FAQ](https://www.newyorkfed.org/markets/rrp_faq.html), [공식 API 명세](https://markets.newyorkfed.org/static/docs/markets-api.yml) 확인 2026-12-27. 공식 결과가 시험 운용 포함하므로 이전 정규 전용 판별 게이트/공지 정보 보존. 잔액/정규 SRF라고 가정하지 않고 D02/03에 실제 당일 낙찰액 합계(시험 포함) 공식 대안으로 연결; 형님 원본 기준선·정의 일치 판정 금지. ON RRP는 Treasury 담보 overnight reverse repo tranche accepted, SRF는 모든 overnight repo Treasury/Agency/MBS accepted 합계, operationDate(운용일) 기준 USD 백만. 중복 운용 ID 합산 금지. 실제 발표시각 미확인 null.
- 기존 research_reference RLS/FORCE 및 anon SELECT/INSERT 없음·sole owner 1, 후보 저장 0, 정확 각 경로 이력 0. [공식 1회 결합 API](https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight) 2026-12-27T10:52:06.132Z 수집. 전체 1,891 운용 결과(Reverse Repo 753, Repo 1,138); 국채 이외 reverse repo 1건 제외. ON RRP 752 운용, SRF 1,138 운용, 각 747 기준일(2023-12-27~2026-12-24), 합계 1,494행, source explicit null 0. source term=Overnight, auctionStatus=Results, operationId 유일/운용일 일치, 결제·만기·담보별 낙찰 총액 일치, 금액 정수 USD→백만 환산, 운용ID 정렬 보존. 결측일 0 보간 금지. 달력 완전성은 별도 미확인. 정규/시험을 추정 제거하지 않음.
- 원천 bytes SHA256 3e48aba7f2470cd7d7fdebb12c951cd7f4100041067572dd1060f58d4990bbc3. ON RRP rows SHA256 e9b3e27b40f5b977cef5dea27b877690ebc8f40ab73f8d1aa01a70c51915e992; SRF rows SHA256 4b946201b6c98017f2e426439dc4df5a7526547eef9c9ba08d599d38496dc2ce. 공통 기존 CAS 각각 INSERT 1; ON RRP exact independent readback 1 2026-12-27T10:55:08.376Z, SRF INSERT 1 (첫 readback 응답 해석 불가) 재조회만 1회 실시하여 exact 1 2026-12-27T10:55:26.291Z. 재INSERT 0. 기존 계정/값 공개 없음. 실제 자료 기반 synthetic-owner projector 각각 747행 및 대안/출처/단위 확인(실계정 D08 아님).
- 단일 그룹 nyfed-overnight-ops, 같은 원 응답 두 지표에 사용, 기존 research_reference 보관·공통 개인 읽기/판본/갱신 대장 계약 재사용. 다음 새 운용일 결과만, 저장 이력 대조, 동일판 skip, 정정 명시 없는 변경 보류. 정규/시험 판별 실검증 미완료; 값은 관측된 합계(추정 아님)로 명시, 추정/보도와 혼합하지 않음. 공식 출처 지정 고지 인접 표시. Node 169/169 통과(신규 synthetic 반례 포함), 실패 0.
- 최신 상태 기존 6·정기 경로 16·보류 25, 전체 47+12 등록, 검증 보류 실제 계정 19·실환경 59, 완전 패리티 0/59. 기존 최초 예정 12/28 07:30 KST 예약 실제 실행 및 신규 그룹 포함 여부 미확인. FINRA/ICE/FRED/TrendForce 권리 제한 및 원 공급자 불명 항목 유지; 명시적 이용조건 위반·보도 경유 우회 금지. 다음 가능한 원천 확인 계속.

# 배치 62 · BTC 일별 공개 라이선스 대안 실제 저장
- 시작 HEAD [cce6c8c](https://github.com/whsmac/investlab-test-pages/commit/cce6c8cbf046f1a4e1977965e02705f9db88c043). 형님 원천 불명인 BTC는 사용자 기존 공식 대안 승인/후속 적극 연결 지시에 따라 Coin Metrics Community PriceUSD 공식 공급자 대안 선택. [Community data package](https://github.com/coinmetrics/product-docs/blob/master/docs/packages/coin-metrics-community-data.md), [Community API 설명](https://github.com/coinmetrics/docs-website/blob/master/api.md), [Free archives license](https://github.com/coinmetrics/data/blob/master/LICENSE), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), [PriceUSD 정의](https://github.com/coinmetrics/docs-website/blob/master/asset-metrics/market/priceusd.md), [coverage](https://coverage.coinmetrics.io/asset-metrics/PriceUSD) 2026-12-27 확인. 비상업 개인 연구/출처와 라이선스 표시/공유 금지. 2025 Community 변경 공지에도 Research Asset Metrics/Reference Rates 유지([공급자 공지](https://www.talos.com/insights/updates-to-coin-metrics-community-data)). Coinbase 직접 exchange 데이터 약관에는 타 사용자 앱/AI 관련 사용 제한이 있어 선택하지 않음([Market Data Terms](https://www.coinbase.com/legal/market_data)).
- 기업 체결 종가가 아닌 Coin Metrics가 발표한 UTC 일말 USD 산출 기준가격, forecast/추정값 아님. 형님 원천/거래소 종가 일치 미확인. 기존 source 후보 및 보호 exact history 0, 실제 계정 사용자 검증 없음. [Community API 단일 범위](https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000) 2026-12-27T11:01:42.318Z 응답: BTC PriceUSD 단일 metric 1,096행, 2023-12-27~2026-12-26, 일자 중복·공백·null 0, pagination 없음. 정확 원천 time(00:00:00.000000000Z 일자 label) 보존; 문서 정의상 해당 UTC 관측일 종료 가격, 미완료 당일 제외. 별도 공표시각/최초 가용 미확인 null. 소스 응답 bytes SHA256 0258bb8181cf67fe8e92e6e82b01a9e3e129fba4319b52f819401e39375a426d; rows SHA256 f1cbcb543a1c52dca88bec0ed348b615b773e398d056c3650510819879f2f1cd.
- 기존 research_reference 공통 runner append INSERT 1; 독립 exact JSONB readback 1 2026-12-27T11:03:42.675Z. 합성 소유자 projector 원천·일말·1,096행·단위·라이선스 확인, 실제 개인 사용자/RLS·트래커 대조는 미실행. 개인 별도 공개 경로 생성 없음. 새 관측일(UTC 완료) only, 기존 저장/판본 검사, 미공표/정의변경은 기록 후 보류, 가격/일자 예측하지 않음. 전체 Node 170/170(새 endpoint/parser/권리·정의·중복·future·partial day 반례), 실패 0.
- 최초 예약 2026-12-28 07:30 기존 일정 새 그룹 포함 여부 미확인. B61~62 실제 신규 일별 관측행 2,590(747+747+1,096), 3문서/정확 재조회 3. 현 6 기존/17 정기 경로/24 보류, 실계정 20·실환경 59, 수용 0/59. 별도 보류(기관/개인/CTA/연기금 수급, FINRA/하이일드, DRAM/NAND/HBM/GPU)의 기존 research_reference 이름/정확 item 후보 metadata 0(값 조회 아님). 공급자 명시 제한을 우회하거나 트래커 정의를 임의 생성하지 않음. 2.5/TEST/main/실발송 금지 유지.

## 배치 63 · 정기 예약 동기화, 보류 카드에 직접 출처 확인 (2026-12-27 KST)
- 기존 "INVESTLAB 공식 지표 수집" 작업을 실제 조회/갱신했다. B59 SOFR, B61 ON RRP/SRF 공식 대안, B62 BTC 공식 공급자 대안까지 정확 parser/runner ID와 기존 receipt 우선, 공표주기 및 원천 계약을 포함시켰다. 실제 업데이트 성공, 활성 true, 다음 실행 2026-12-28 07:30 KST(일간 기존 일정 동일). M2/CFTC 기존 작업 및 1단계 경로 변경 없음, 새 예약 0. 최초 자동 실행 결과는 아직 없으며 수집 성공으로 판정하지 않는다.
- [기존 원천 검토](./phase15-held-source-review-20261227.md) 24개 보류 카드에 원천 후보·정의·이용조건·검토일·외부 원천/정의 참고 링크를 접어서 표시한다. InvestLab 미수집 및 트래커 동일 원천 미확인 표시, 직접 열람만(자동 요청·DB 저장 없음). VIX 가격/차트 링크는 제공하지 않고 이용조건 링크만 표시. 보도·추정값 계약은 유지하되 원천 불명/명시 금지 자료에 신규 값을 만들지 않는다.
- 영향 통합시험 `node --test tests/phase15-application-integration.test.mjs` 1/1 통과, 24카드·source rel·VIX 제한·정기 연결 항목 비노출·기간 선택 열림 상태 보존, 외부 요청 없음. B62의 170/170 전체 시험 근거 재사용; B63 별도 전체 반복시험 생략. 신규 자료 요청/DB 쓰기 0. 등록 59/59, 6 재사용/17 정기/24 보류, 실제 계정 20 및 실환경 59 보류, 실제 패리티 0/59. 2.5/TEST/main/실발송/권한/결제/자격증명 변경 없음.
- 다음: 12/28 최초 자동실행 결과·신규판 exact receipt 확인, 원천 제한 및 미확정 정의의 실제 해소 근거 확보 시 해당 항목만 진행, D08 실계정/트래커 대조 사용자 검증 후 항목별 수용 판정. 보류 원천 실제 값은 임의 수집/작성하지 않는다.

## 배치 64 · Muse 원천 확인 / NDX 정기 경로 및 보도 추정 2건 (2026-12-27 KST)
- 기준 HEAD 0e11bf704c06d0c6d46683e8dd44ac27bfec3f09 (B63). [DollarLiquidity 이용조건](https://dollarliquidity.com/en/license) 2026-12-27: 일반 valuation 라이선스 데이터 추출·저장·재차트 금지, 독립 산출 ndx-forward-pe API 명시 CC BY 4.0 예외만 허용. [정확 요청](https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096) 1회, 기존 원천 후보 metadata 0, 보호 exact history 0. 실제 134행 2026-08-06~2026-12-27, 관측일 사이 10일 공백/이전 3년 미확보, zScore 및 valuation archive 제외. 최초 제공/발표 시각 추정 금지. 독립 계산 예상실적 P/E(추정); 공급자 같아도 형님 실제 series/기준선 미대조. 원문 bytes SHA256·rows SHA256·관측/수집일/출처 receipt. 기존 CAS INSERT 1 + 독립 exact JSONB readback 1.
- [Luminix HBM 환산 보고서 2026-12-18](https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1), [매일경제 원 보도 2026-10-02](https://m.mk.co.kr/news/business/12167164), [Luminix §6/8](https://www.useluminix.com/terms) 개별 인용/자체 분석 가능, 대량 스크래핑·재판매 금지. HBM3E 36GB 12-Hi 스택 환산 추정 1개, 원 보도일 기준(실제 계약 체결일 아님).
- [Aliteq H100 기사 2026-12-27](https://aliteq.com/h100-price?v=dec27), [편집정책](https://aliteq.com/editorial-policy). Detail table eBay/GPU Poet H100 PCIe 80GB 세 표본 호가 평균, 관측 2026-12-25/기사 2026-12-27, 단일 공개 사실 개인 연구 참고만. 자동 추출/DB feed 이용권 미확인. 두 보도값 기존 후보 metadata 0, 보호 exact history 각각 0. 공통 research_reference CAS append 각각 1 + 독립 exact readback 각각 1, 총 2문서/2행. 별도 curatedReport true, estimated true, 원 출처, 보도일/관측일 분리, 수집 시각, normalized selected rows digest(원문 전체 hash 아님), 개인 기술통계 전용, 정기 수집 미활성, 원문·가격·개인 SQL GitHub 미저장. 두 항목은 정기 보류 목록에 남지만 개별 보도값 보관 상태.
- 추가 출처 확인: [Fed FSR 2026-11 Figure 1.4](https://www.federalreserve.gov/publications/2026-november-financial-stability-report-asset-valuations.htm) S&P500 NTM P/E LSEG IBES 제3자 자료. [SignalFresco terms](https://signalfresco.com/terms/) 차트별 권리 확인 필요; [ChartRow terms](https://chartrow.com/terms) 개인 화면 열람 외 자동 접근/데이터베이스 및 제품 populate 금지. DollarLiquidity SOX valuation은 NDX 예외 불적용. TrendForce DRAM/NAND, CNN Business, Yahoo VIX, 금융기관 수급/ETF 보도 추정 출처, Finnhub 관심종목 Muse 확인. 실제 규격·시장/관측창·이용조건 미해결은 기록만; VIX/VXN 개인 오프라인 경계. Alternative.me 공급자 동일 확인(기존 1,096행 그대로, 새 요청 0). 관심종목은 기존 1단계 공통 경로/원장 읽기 유지, 새 키/계정/시세 API 미도입.
- 검사: 신규 3문서 독립 exact readback 3, 실제 저장 payload 기반 합성 소유자 projector 134/1/1행 및 예상/보도·부분 표시 일치, phase15 테스트 167/167 (정확 endpoint/역사공백/curated 허용범위·owner·estimated 반례 및 기존 회귀). 실사용 계정/트래커 화면 비교 아님. 현재 등록 59/59, 기존 6/정기 18/정기 보류 23(그중 개별 보도값 2, 값 미수집 21), 실계정 23·실환경 59 보류, 수용 0/59. 최초 12/28 07:30 KST 실행 미검증, 기존 예약에 독립 NDX API만 추가 예정. 다른 금지사항 유지.

## 배치 65 · 비트코인 ETF 공개 집계 보도값 / 원천 제한 구체화 / 예약 동기화 (2026-12-27 KST)
- B64 HEAD 682cc57bdf90d32db2da1ef4618904eb61ebac47 GitHub 브랜치 반영 완료. 기존 단일 INVESTLAB 공식 지표 수집 예약을 실제 갱신 성공(활성, 2026-12-28 07:30 KST 동일), NDX 명시 예외만 추가, 17→18 종. 최초 실행 성공 아직 미검증.
- Muse ETF 웹 보도 추정 방식: [Farside 미국 현물 BTC ETF 순유입 원표](https://farside.co.uk/BTC/) 2026-12-27 확인, 실제 12/24 단일 일별 전체 합계 USD 백만. [Farside 원천 설명](https://farside.co.uk/) 일별 집계 및 미국 저녁 시간 업데이트, 정확 해당 판 게시시각 불명. 원표 copyright all rights reserved, 자동/대량 복제 허용 근거 없음. [12/25 Cointelegraph 보도](https://cointelegraph.com/news/bitcoin-etfs-281m-christmas-reverse-weekly-losses) 확인했으나 [§3/10](https://cointelegraph.com/terms-of-service) 자동/AI·파이프라인 제한으로 보도 원문/데이터 수집 경로를 사용하지 않음. Farside 공개 단일 사실만 개인 연구 보관, 공식 통계/트래커 실대조 또는 재배포 허용으로 해석하지 않음.
- 기존 후보 metadata 0, 보호 exact history 0, 공통 curated report CAS append 1 및 별도 exact readback 1. 추정/보도 집계 표시, 최초 공표일 null, 관측일 2026-12-24, 일별 구간 start=end, 출처 링크 및 수집시각·버전·selected-row SHA, 개인 scope 유지. 실제 값/SQL 저장소 외 비공개 유지. 1일 순유입 조회, 1주/1개월/6개월/1년/3년 전체 창 부족 표시, 공백 0 추정 금지. 자동 정기수집/역사 자료 보류. 실제 payload 기반 synthetic projector 1행/1일 가능/1주 불가 검증. phase15 전체 테스트 167/167.
- TrendForce [12/23 공개 spot 보고서](https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december) DRAM DDR4 1Gx8 3200MT/s 및 NAND 512Gb TLC wafer별 시세와 관측일 존재; [약관 §6(2)](https://www.trendforce.com/about/terms) 사전 서면 동의 없이 복제/변형/표시 및 crawler 수집 금지. 수치 저장 없이 링크·정의·보류 근거 기록. GS [12/23 기사](https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html), GS [12/19 전망](https://en.theblockbeats.news/flash/383706), JPM [12/18 기사](https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html) 월말/연말/분기말 전망의 기간/정의 상이, 실제 일간 매수 추정치 아님. 실제/전망 혼합 금지; 원천·기간·권리 확인 대기. 
- 최신 47지표 6 기존/18 정기/23 자동수집 보류(개별 사실 보존 3종 HBM GPU BTC ETF, 미수집 20). 59/59 등록, 24 실제 계정·59 실환경 보류, 0/59 수용. 2.5/TEST/main/실발송/결제/자격증명/권한 변경 없음.

## 배치 66 · Hansuk 전 지표 일일 확인 및 보도 사실 이력 확장 (2026-12-27 KST)
- 시작 HEAD [b94226b](https://github.com/whsmac/investlab-test-pages/commit/b94226be5abce155144b53fd6c76560d38c207c8), feature/phase15-market-trends-20261226 실제 HEAD 확인. Hansuk 최신 지시에 따라 47개 모든 지표 일일 체크(기존 6 재사용·신규 공식/독립 18·웹 보도 후보 22·VIX 오프라인 제외 1)와 실제 공표 관측 신규 저장을 분리. 일일 기록에는 값 대신 정확 관측일/출처/receipt 및 실제 확인 결과; 원래 저장값 중복/재수집 금지. 59/59 등록, 보조 금 기존 별도.
- [CBC뉴스 2026-12-25 기사](https://cbci.co.kr/news/articleView.html?idxno=639181) 다우 DJIA 및 Nasdaq Composite의 12/24 미국 조기폐장 각각 개별 공개 종가 사실, [NYSE 휴장·조기폐장](https://www.nyse.com/trade/hours-calendars?os=os%2F) 및 독립 시장 보도 교차 확인. [CBC 서비스 이용조건](https://cbci.co.kr/com/service.html) 개인 연구 개별 사실만, 원문/표/대량 취득/공식 지수 series rights 확대 없음; 원문/수치 GitHub 미저장. 각 기존 보호 exact history 0, 공통 개인 research_reference SERIALIZABLE/CAS insert 1 + 독립 verifySQL exact_matches 1, 총 2문서/2행. 보도일 12/25 및 관측일 12/24, 별도 수집시각/출처/버전/estimated true와 exact normalized rows SHA. 실제 private payload 기반 합성 owner projector 각각 1행, 12/24·12/25·추정/보도·불완전 이력 확인. 실제 사용자 인증/실화면 아님.
- CURATED 후속판 정확 source·동일 provider/series/단위/기준·정의의 독립 새 관측/검토 근거(reads+rightsCheckedOn), 동일 날짜 및 공백 보간 금지, scalar/multi·flow 구분, 수집 이력 위변조/owner/metadata 불일치 차단. exact receipt 기반 이전 자료와 새 판 이어 읽기; 실패한 새 판으로 기존 확인된 보존판을 덮어쓰지 않음. 기존 3종 HBM/GPU/BTC ETF 유지. 정기 source 권리 보류는 별도.
- `phase15-daily-review.mjs`, `phase15-daily-review-events.mjs`, `scripts/prepare-phase15-daily-review.mjs`: 47 exact id worklist/일일 기록 validation, 신규/정정/보강 실제 receipt와 날짜·출처·KST 완료시각 일치, 개인값/비밀 URL/Wrong-date/중복 차단. 화면 update ledger에 일일 점검일/관측일/출처 링크와 별도 이전 점검/미확인 표시; 실수용은 별도. 12/27 초기 수동 대장 실제 같은날 저장 18종+기존 읽기 smoke 5종+원천 권리/정의 점검 7종(5 권리·2 정의)=30, 미점검 16, VIX 제외 1. [SOX Nasdaq 공식 역사](https://indexes.nasdaq.com/Index/History/SOX) 12/24 기준 시세 존재, 공식 표/entitlement 높은 제한과 독립 확정 보도 미확보; 저장 0. 기존 B64/B65 TrendForce DRAM/NAND, LSEG FSR P/E, ChartRow, GS CTA/pension 정의/권리 근거 재사용. 모든 지표 실제 일일 수집 성공은 아님.
- 전체 phase15 Node 회귀 172/172, 새 2판/잘못된 source·review/flow/단위/일일 누락·중복/기준일 조작·future·offline·DOM 검증 포함. 47 중 29종 연결 경로(6/18/5), 값 미수집 18, 공식/정기 원천 보류 23(5 개별 보도값 있음), 실제 계정 26/실환경 59, 완전 패리티 0/59. 첫 정기 12/28 07:30 KST 실제 실행 및 일일 점검 결과 대기. 기존 단일 예약만 최신 B66 계약으로 갱신 예정; 완료는 별도 결과 확인. 2.5/TEST/main/실발송/결제·자격증명·권한·공유 변경 없음.

## 배치 67 · 예약 반영 실제 확인 / 일일 47개 상태 대장 보강 (2026-12-27 KST)
- B66 [1de4ef3](https://github.com/whsmac/investlab-test-pages/commit/1de4ef3609eb3b7092efe1df2feed445d95da7dd) 실제 branch 반영 성공. 기존 단일 예약 prompt 실제 업데이트 성공/서버 반환 전체 본문 exact 일치. 다음 12/28 07:30 KST, DAILY·활성 unchanged, 새 자동화 0. 실제 첫 실행 성공은 미검증.
- B66 최초 30개 상태 수동 대장에 후속 같은 KST 날짜 전체 47개 상태 run append, 기존 판 불변. 46 온라인 상태 확인(18 실제 당일 저장 증거 + 5 기존 재사용 + 1 정책 동일 + 1 M2 미공표 + 4 H.4.1 조회 실패 + 9 권리 보류 + 7 정의 보류 + 1 적합 보도 미확보), 1 VIX 온라인 제외, 미점검 0. 권리·정의 보류와 신규 저장 성공을 혼동하지 않는다. [공식 H.4.1](https://www.federalreserve.gov/releases/h41/current/) 12/17 최신, 12/24 새 판 접근 실패, [정책금리](https://www.federalreserve.gov/monetarypolicy/openmarket.htm) 12/10 동일, [M2](https://www.federalreserve.gov/releases/H6/current/) 12/22 기존 저장판 동일. 원천 기존 역사 재요청/DB 추가 쓰기 0.
- 나스닥 선물 독립 분석의 12/24 NQH27 실제 정산 보도는 [AlgoIndex 이용조건 §6~7](https://algoindex.com/terms-of-service) 자동 질의/복제·표시 제한. FINRA 신용잔고 해설 [VettaFi 이용조건](https://www.vettafi.com/terms-of-use) DB compilation/storage/간접 복제 금지. [대안 CDX IG DTCC 거래 산출](https://terminalfin.com/derivatives/credit/indices) 정의·판형·권리 미확정, CDX HY 대체 불가. CNN 공식 접근 실패/서드파티 인용 시각/정의 불일치, 개인·기관 순매수 일간 추정 증거 미확보, FactSet 예상 EPS/매출 성장률 일부를 트래커 실제·전망 및 순이익률 복합항목으로 대체 금지. 상세 근거 B66/B67 [실행 계약](./phase15-recurring-collection-20261227.md). 47 중 29 값 연결/18 미수집 유지, 23 직접 정기 원천 보류(5 보도값 보존), 59 등록/0 실수용, D08 실제 계정 26/실환경 59. 2.5/TEST/main/실발송/자격증명·권한·공유 변경 없음.

- 전체 로컬 phase15 회귀 173/173 성공, 최초/후속 판 append 보존, 46 확인·1 offline, 실제 실패/동일/미공표/권리 상태 분리 검증.

## 배치 68 · SOX 독립 보도 사실 연결 / 일일 점검 판본 선택 (2026-12-27 KST)
- 시작 HEAD [e8fa0a7](https://github.com/whsmac/investlab-test-pages/commit/e8fa0a76d43065b7676cba3ccf4ae6e4fe6669b0). 최초 예약 활성 및 다음 12/28 07:30 KST 확인, 실제 자동 실행 이력 없음. 기존 저장 및 공통 수집 경로 유지.
- [마켓타임스 송명학 기자 12/25 06:41 KST 시장 마감 보도](https://markettimes.co.kr/2026/12/25/뉴욕증시-마감-12월-24일-미중-무역휴전에도-ai칩-규제-강/)의 SOX(PHLX Semiconductor 가격지수, SOXX ETF 아님) 12/24 미국 조기폐장 종가 단일 사실을 독립 보도 및 [Nasdaq 공식 지수 역사](https://indexes.nasdaq.com/Index/History/SOX)와 기준일 교차 확인. [마켓타임스 이용조건 §7](https://www.markettimes.co.kr/terms-of-service/) 12/27 확인: 영리/제3자 제공 및 무단 전재 제한 준수. 개별 공개 사실 한 건과 출처만 개인 연구에 보존, 기사 표현/표/원천 시계열 또는 자동 harvest 권리 승인 아님. 정확 자료/정의와 규칙은 curated-report-policy, receipt에 기록.
- 기존 private research_reference 후보 0, 보호 exact history 0. 공통 SERIALIZABLE CAS append INSERT 1, 별도의 exact JSONB readback 1. 실제 저장 payload 기준 합성 소유자 projector 1행, 관측일 12/24·보도일 12/25·보도/추정 표시·불완전 이력 확인. 실제 값은 private 저장만, GitHub에는 hash/receipt 및 출처 metadata만; 실계정 인증 검증이 아님. 직접 Nasdaq 공식 series 정기수집 권리는 그대로 보류. 47 중 30 연결(6 기존/18 정기/6 개별 사실), 미수집 17, 23 직접 정기수집 보류(6 사실 보존).
- 일일 기록 V1에서 과거 보류 항목이 정기 경로로 바뀌면 기존 기록까지 오류로 처리될 수 있는 문제 해결. 현재 경로와 무관하게 최초 12/27 두 V1 판의 당시 경로를 보존. V2 판은 각 항목 mode/route를 함께 보존하고 신규 draft의 현재 worklist 일치·receipt·KST/UTC·증가 시각을 검사. 정상화된 runner 출력만 append. 과거 판 변경 없음. 기존 2판 외 12/27 세 번째 수동 실제 근거판 추가: 저장 확인 19(새로 저장한 SOX 1 포함), 기존 재사용 5, 동일 1, 미공표 1, 적합 보도 없음 1, 권리 보류 8, 정의 보류 7, H.4.1 확인 실패 4, VIX 온라인 제외 1. 46개 온라인 상태 근거·20개 주의 대상·미점검 0. 새로 19개 수집했다는 의미 아님.
- 시장 동향 갱신 대장에 과거 날짜·판본 선택, 당시 경로·결과/관측일·출처, 실패/보류/미점검 필터, 현재 읽기/관측값 별도 표시. 일일 대장 오류는 대장만 보류시키며 기존 독립 읽기를 숨기지 않음. [실행 계약](./phase15-recurring-collection-20261227.md) 및 [보류 원천 검토](./phase15-held-source-review-20261227.md) 업데이트. 전체 phase15 Node 회귀 176/176 성공, UI 경로 표시 추가 후 해당 앱 통합 재시험 1/1 성공. 과거 모드 변경/변조, 기간/판본 선택, 전환 시 추가 외부 fetch 없음 검증(합성·로컬).
- 59/59 등록·실제 계정 27/실환경 59 보류·실제 나란히 대조 수용 0/59. 첫 예약 실행 결과 및 다음 신규 공표/적격 보도, 실제 D08/실환경 증거가 후속 판정 조건. 2.5/TEST/main/실발송/권한·결제·자격증명·공유 변경 없음. 단일 기존 예약을 V2 계약으로 동기화할 예정(실제 반영 결과는 후속 기록).

## 배치 69 · 기존 예약 B68 V2 계약 확인 (2026-12-27 KST)
- B68 [13b1094](https://github.com/whsmac/investlab-test-pages/commit/13b10940da7cd3c4f81083ce1c5ccdee58a0f3f3) 실제 개발 branch 반영 성공. 기존 단일 INVESTLAB 공식 지표 수집 예약의 본문에 B68 최신 계약(정상화 V2 stdout append, 기존 2판 불변, SOX 기존 저장/정기 보류, 17 미수집, 4 H.4.1 새판 확인 우선) 추가. 이후 별도 조회로 실제 기존 본문+현재 추가 계약, same schedule, 활성 true, 다음 2026-12-28 07:30 KST, last_run_time null 확인. 새 예약 0; 예약 활성은 실자동 실행 성공 아님.
- 30/47 값 연결, 직접 정기 보류 23, 실계정 27/실환경 59·수용 0/59, B68 전체 176/176 및 UI 표적 1/1 증거 유지. 새 데이터/재시험·배포 없음. 다음 실행의 실제 저장/실패/미확인 기록 확인 후 새 판 기준 추가 검증. 2.5/TEST/main/발송/권한·자격증명·결제·공유 변경 없음.

## 배치 70 · CNN 공포·탐욕 및 S&P500 선행 P/E 독립 보도/추정 대안 연결 (2026-12-27 KST)
- 시작 HEAD [ea0ce77](https://github.com/whsmac/investlab-test-pages/commit/ea0ce777e61a2d3655fa5848489ac540b7ab9784), 기존 예약 활성, 12/28 07:30 KST 최초 실행 대기, last_run null. 기존 자료 추가 재수집 없이 미수집 후보만 탐색.
- [AktienCheck 독일어 편집부 원보도 12/25 09:08 CET](https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026) FAQ가 12/24 미국 장 마감 후 CNN Business 주식시장 Fear & Greed Index 0~100 포인트 값을 명시. [Investrade 독립 12/24 마감 논평](https://investrade.com/market-review-december-24-2026/) 같은 지수 수준 참고(공식 CNN 산식/시각 근거로 삼지 않음). [법적 고지](https://aktiencheck.de/impressum), [광고주 계약](https://www.aktiencheck.de/home/agb.m) 12/27 확인. 일반적 데이터피드 이용권 또는 CNN 원표/일괄 역사 저장권 부여 없음. 독립 기사 단일 공개 숫자 사실 및 출처만 Hansuk의 개인 연구 보도값 승인 범위에서 저장. 원문 독일어 확인, 영어 AI 번역·사이트 연속 원표 및 기사 표현은 수집하지 않음. 공식 CNN 직접 접근·자동 원천 및 실제 트래커 대조 보류. VIX 수치는 수집/저장/연결하지 않음.
- [Grant Bishop 12/24 분석 기준 독립 추정 보고](https://grantbishop.com/answers/is-the-sp-500-overvalued) 12/23 S&P500 종가와 [FactSet 12/18 Earnings Insight](https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826.pdf) 12/17 종가 기준 NTM 예상이익을 고정한 자체 산술 대안. 보고 산식 및 실제 계산의 반올림 일치 검토. 기계 초안·인간 승인 명시, 최신 공식 컨센서스와 다름. [12/14 갱신 이용조건](https://grantbishop.com/terms) 출처 링크 및 짧은 인용 허용, 전문 재게시/유료 제공에는 허가 필요; 별도 데이터피드/FactSet 표 복제 아님. 12/24 분석 as-of와 실제 게시일 구분, 게시일·시각 미확인 null. FSR LSEG IBES 실제 컨센서스/동일 10년 평균이 아님을 명기.
- 기존 보호 research_reference 좁은 후보 조회 CNN 0 / P/E 0, exact history 각 0. 기존 단일 CAS 보호 경로 각각 INSERT 1 및 별도 exact JSONB readback 1 총 2행/2문서, DB schema/RLS/owner/권한 변경 0. 실제 값·계정은 GitHub 미포함, metadata receipt만 추가. 두 실제 payload의 합성 owner projector 각각 1행 복원, 12/24 및 12/23 관측일·CNN 12/25 보도·P/E 게시일 null, 추정/보도, 불완전 이력, P/E 대안 정의 확인. 실계정 D08 검증 아님.
- CNN 포인트 0~100 정수 검증(0 유효), P/E 보도·추정 대안이 공식 대안으로 잘못 표시되지 않도록 UI 및 exact definition payload 검증. 후속 P/E는 동일한 직전 FactSet NTM 이익 고정 산출법만, 추정 기준 발표일 단조 및 관측일 이하, 날짜가 포함된 정의가 실제 새 날짜와 일치하는 경우만 append. 기존 실제 저장 payload 불변. 전체 4번째 일일 확인판(V2) append: 이전 19 저장 근거 + 2 = 21, 재사용 5, 동일 1, 미공표 1, 적합 보도 없음 1, 권리 보류 7, 정의 보류 6, H.4.1 실패 4, VIX 온라인 제외 1. 46 온라인 점검, 18 주의, 신규 실제 저장은 두 개만. 기존 판 불변.
- 검증: 전체 local phase15 Node 177/177 통과(후속 정의 게이트 보완 전); 두 실제 보존 payload 기반 합성 owner 전체 앱 DOM 1/1 성공, 대안 명시·이탈 시 해제·기존 공용 5 fetch 유지, 실제 사용자 로그인/실기기 아님. 후속 P/E 날짜 게이트 추가 후 관련 일일·정기수집 표적 시험 24/24 통과.
- 현재 47개 중 32 값 연결(6 재사용/18 정기/8 개별 보도 추정), 15 미수집, 직접 정기 원천 23 보류, 실제 계정 29/실환경 59 보류, 59 등록·실수용 0/59. 첫 예약·실대조 및 신규 적격 자료 모두 미완료. 2.5/TEST/main/실제 발송/권한·결제·자격증명·공유 확대 없음.

## 배치 71 · B70 예약 계약 실제 반영 확인 (2026-12-27 KST)
- B70 [a4eeb76](https://github.com/whsmac/investlab-test-pages/commit/a4eeb768e61c7424fb26f2373350a70eb2530c3f) 개발 branch 반영 후 기존 단일 INVESTLAB 공식 지표 수집 task 본문에 최신 32/47 연결, 미수집 15, CNN/P/E 기존 저장 2건 중복 금지와 차후 정확한 대안/단위/실제 날짜 검증 계약 추가. 별도 조회로 본문 exact 일치/같은 일정/활성 true/next 12/28 07:30 KST/last null 확인. 새 예약 0, 강제 실행 0. 첫 정상 실행 성공 미검증.
- B70 검증 전체 177/177 및 실제 보존 payload 합성 앱 1/1, 후속 정의 표적 24/24. 32/47 연결, 23 직접 정기 보류, 15 미수집, 29 실계정·59 실환경 보류, 실수용 0/59. 이후 실제 신규 공식 공표/적격 보도 및 첫 자동 실행 증거 확인, D08 실환경 별도. 2.5/TEST/main/실제 발송/결제·권한·자격증명·공유 변경 0.

## 배치 72 · CDX IG/HY 공개 거래 집계 대안 연결 (2026-12-27 KST)
- 시작 HEAD [f05e7b5](https://github.com/whsmac/investlab-test-pages/commit/f05e7b5804d849d45cebb2c57a31c3b825c1d322). 기존 예약 12/28 07:30 KST 활성/last null, 기존 32 연결 자료 재수집 없음.
- [Open-Sourced Rates Observatory Credit](https://irates.today/credit.html), [About/Downloads/Terms](https://irates.today/about.html) 12/27 확인: CFTC Part 43 DTCC 미국 SDR 공개 거래의 독립 집계, 출처 표기하여 derived series 이용 허용, 원천 거래 또는 S&P DJI 라이선스 자료 미재배포. 동적 페이지 실제 화면에서 최신 거래일 12/24, IG 5Y 표본 51건의 거래 spread 중앙값 및 HY 5Y 표본 103건의 가격 기반 equivalent spread(bp) 표시 확인. HY 가격 포인트와 환산 spread를 구별(회수율 40%, flat hazard, SOFR 5년 할인, 분기 프리미엄); 공식 S&P DJI 시세/정식 지수 마감·전체 시장 아님. 12/25 무거래, 12/26 build; 정확 최초 게시일/시각 null, 관측일 12/24. 5년 bucket 4.3~5.6년 및 최소 5건 최신 만기, roll/공백 주의. 출처의 derived series JSON 링크는 식별했으나 본 배치는 화면 표시된 단일 관측만 보관. 별도 원표/이력 파서나 공식 직접 자동 경로 미활성, 트래커 exact 정의/단위 미대조.
- 기존 개인 research_reference CDX/irates 후보 document 0; 보호 exact history 각각 0. 기존 공통 CAS append 각 1문서/1행, 별도 exact JSONB readback 각각 1(총 2), 기존 DB/RLS/schema/권한 변경 없음. 값은 GitHub 미보존, receipt/정의/출처만. 두 항목 모두 private-descriptive-only, curatedReport/estimated, modelEligible 및 최초가용 false. 실제 payload 합성 owner 앱(1/1) 및 전체 local 177/177 실패 0. bp 단위·대안 라벨·출처/관측일·이탈 비노출 확인, 실계정 및 실기기는 별도 대기. Supabase changelog 12/27 확인, 기존 CAS SQL 계약 재사용; 신규 DB 기능 없음.
- 5번째 같은 날 V2 수동 점검판(선행 4판 불변): 저장 확인 23(그중 이 배치 신규 2), 재사용 5, 동일 1, 미공표 1, 적합 보도 없음 1, 권리 보류 7, 정의 보류 4, H.4.1 실패 4, VIX 오프라인 1, 온라인 46/주의 16. 이 날 누적 저장 근거이며 23개 신규 수집 또는 최초 자동 실행 성공 아님.
- NQ: CME 공식 정산가/최종 거래가 구별 필요, [CME 계약 사양](https://www.cmegroup.com/markets/equities/nasdaq/e-mini-nasdaq-100/specs), [이용조건](https://www.cmegroup.com/market-data/distributor/files/cme-group-data-licensing-policy-guidelines-and-non-display-licensing-faq.pdf) 기존 제한. 독립 보도 후보가 정산가/last trade 혼용, [Velocity PDF](https://velocityfinancialbrokers.com/research/weekly/2026-12-26-weekly-market-report.pdf) private circulation 및 [복제 제한 §7](https://velocityfinancialbrokers.com/legal/VFB-Terms-and-Conditions.pdf); 신규값 없음. [ZX Capital 재이용 조건](https://zxcapitalgroup.com/license.html) 메모리 가격 앱/사이트/report 탑재 및 scheduled/bulk 수집 사전 허가 조항 때문에 DRAM/NAND 신규값 없음. 제한 원표 우회 금지.
- 현 34/47 값 연결(6 기존/18 정기/10 독립 사실·추정/집계 대안), 13 미수집, 직접 정기 원천 23 보류, 31 실제 계정/59 실환경, 등록 59/59·완전 패리티 0/59. 기존 task에 CDX 대안 새 관측일 확인/후속 append 지시 반영 예정(실제 반영은 후속 기록). 다음: JSON 이력 schema/series 명확할 때 별도 검증, 12/28 07:30 첫 실제 자동수집 결과, 신규 적격 자료, D08 실대조. 금지 범위(2.5/TEST/main/실발송/결제·권한·자격증명·공유 변경) 유지.

## 배치 73 · B72 기존 예약 반영 확인 (2026-12-27 KST)
- B72 [7cff3d9](https://github.com/whsmac/investlab-test-pages/commit/7cff3d92edf549289140311982b4ba088a8d632f) 개발 branch 반영, 기존 단일 INVESTLAB 공식 지표 수집 task에 CDX 두 대안의 출처/정의·새 실제 관측일/중복·휴장 및 provisional/정정 보류 조건 추가 성공. 별도 조회로 본문 exact 일치, 일정 동일, active true, next 2026-12-28 07:30 KST, last null 확인. 신규 예약·강제 실행 0. 자동 실행 성공 아님.

## 배치 74 · CDX 이력 전용 원천/정의 사전 판별 (2026-12-27 KST)
- B73 HEAD 1263d0f. [공개 derived JSON](https://irates.today/cds_series.json) 실제 브라우저 표시 구조 확인(2024-09-02~2026-12-25 실제 일자 602개 및 _meta/_defs/_schedule_db, build label 2026-12-26T07:32:23 시각대 미상). [출처 표기 이용권](https://irates.today/about.html), [방법론](https://irates.today/credit.html). 각 CDX.NA.IG/HY idx 5y bp/exp/n/model 관측 데이터: 각각 575 valid dated records, 12/24 화면 반올림 값과 고정밀 JSON의 반올림 일치. 12/24보다 앞선 실제 누락 후보 각각 574(2024-09-03~2026-12-23), 날짜 키 중 무자료 26 및 만기 전환 각 5, 검토 대상 열의 잘못된 필드/표본수/만기 0. 12/25 무거래. 12/24 기존 귀속값 재저장하지 않고, 소수점 신규 필드/정정판 여부 별도 검토.
- [parser](../src/market/phase15-irates-cdx-policy.mjs) 및 [offline CLI](../scripts/parse-phase15-irates-cdx.mjs): 특정 family/5Y/관측일/스프레드 bp·만기·printCount≥5·모델 검증, 메타 convention 변경 fail closed, 허용 메타 키 분리, build은 시간대 미상 label, 미래 날짜·중복 기준일·잘못된 가격 단위 거부, 기존 12/24 anchor와 반올림 일치 및 cutoff exclusive, 실제 무관측·roll break. API/브라우저 추가 자동 호출 없음. 검증 2/2 합성 parser; 실제 페이지 field 점검 별도. 저장·정기 feed·표시 archive 통합은 아직 구현/실행하지 않음. 실제 원본 전체 파일 실행 환경으로 전달되지 않아 parser에 실제 파일 입력하지 않았고, 기존 2문서 불변. 다음: 전용 archive 판본/범위 비교·append/readback 및 공통 reader에서 roll을 끊고 기존 최신 관측 보존 검증; 574×2 후보를 데이터 수집 성공으로 세지 않음.
- B72/73 34/47 연결(6/18/10), 13 미수집, 직접 정기 원천 23, 31 실제 계정/59 실환경/0 실수용 유지. 최초 예약 12/28 07:30 그대로. 2.5/TEST/main/실발송/권한·결제·자격증명 변경 없음.

## 배치 75 · CDX 공개 이력 실제 보강/기간별 공통 읽기 (2026-12-27 KST)
- 시작 HEAD c3028a5 (B74). 명시 출처 표기 허용 [공개 집계 JSON](https://irates.today/cds_series.json) 및 [권리](https://irates.today/about.html), [방법론](https://irates.today/credit.html). 이미 확인한 브라우저 DOM의 date/idx CDX.NA.IG·HY 5y bp/exp/n/model 및 _meta만 선택하여 작업공간으로 전달, 선정 원천 602 날짜 키, 99,721 bytes. 원문 전체 응답 hash가 아니라 normalized selected rows SHA256만 사용. 12/24 반올림 anchor 기존 저장 그대로 유지. 실제 parser 각 574행(2024-09-03~2026-12-23), 무관측 date key 26·만기 전환 5씩. parser/runner 실제 값은 개인 저장 전용, GitHub 미포함.
- 자체 archive 경로를 새 DB로 분리하지 않고 기존 curated series/primary/공통 research_reference CAS에 역사판 flag만 추가. 보호 exact history 각각 기존 B72 1 키·누락 후보 0행; 이전에 저장된 12/24 제외. 새 INSERT 각각 1문서/574행, 별도 exact JSONB readback 각각 1, 총 1,148 실제 신규행/2문서. 원판 수정/삭제·RLS·스키마·다른 데이터 변경 없음. 원천 bp·만기·표본수·quote model 저장, 역사판 기준 최초가용/공표 시각 null, estimated·private-descriptive-only·modelEligible false. 기간 차트 공통 projector에서 날짜 중복/수정·정의 위조를 거부하고 만기 전환/무관측 및 기존 반올림 화면 관측 경계를 끊음. 현재각 575 관측(2024-09-03~2026-12-24), 3년 전체 범위/원천 이전 이력/실대조 미완료.
- 실제 보존 4 payload 합성 owner projector 각 575행/단위 bp/현재 12/24 유지 및 134/135 breakBefore, 실제 합성 전체 앱 DOM 1/1. 표적 fixture 18/18(archive CAS/정확 읽기, 반올림 anchor 불변, expiry roll, 잘못된 unit/겹치는 좌표 거부). 실제 사용자 계정·실기기 아님. 12/27 일일 대장 5판은 변경하지 않고 동일일 신규 역사 보강 별도 기록; 현재 관측일이 12/23으로 역행하지 않게 유지.
- 34/47 연결(6 재사용/18 정기/10 대안·보도), 13 미수집, 23 직접 정기 원천 보류, 31 실제 계정/59 실환경/0 실수용. 기존 task는 일일 새 관측만 확인, 역사 전량 재수집 금지. 12/28 07:30 첫 실제 정기 실행 결과 및 D08/트래커 실대조 대기. 금지 범위 그대로.
- 전체 phase15 local 회귀 180/180, 실패 0(B75), 정확 private actor 합성 DOM 1/1. 원천 파일 선별 자료/실제 값/SQL/개인 identity는 개발 기록에 저장하지 않음.

## 배치 76 · B75 기존 예약 반영 확인 (2026-12-27 KST)
- B75 [c73f95a](https://github.com/whsmac/investlab-test-pages/commit/c73f95ac4042c7ff7c7acb81a196365f178c56de) 개발 branch 반영, 기존 단일 task에 574×2 과거 실제 보관·기존 12/24 기준일 보존·동일 원천 역사 재수집 금지, 새 관측일만 확인 계약 추가. 별도 조회 본문 exact 일치, 일정 동일, active true, next 2026-12-28 07:30 KST, last null. 신규 예약/강제 실행 0; 최초 자동 실행 성공 미확인. 34 연결/13 미수집/23 직접 정기 원천 보류, 31 실계정/59 실환경/0 완전 패리티. 2.5/TEST/main/실발송/비용·권한·자격증명 변경 없음.

## 배치 77 · FINRA와 구분되는 연준 Z.1 분기 대안 연결 (2026-12-27 KST)
- 시작 HEAD d9a24fe(B76). Board [series definition](https://www.federalreserve.gov/apps/fof/SeriesAnalyzer.aspx?bc=%3AFV153167005&s=FL153167005&suf=Q&t=), [2026-12-10 release F4.6.s line 36](https://www.federalreserve.gov/releases/z1/20261210/html/F4_6_s.htm), [Board disclaimer](https://www.federalreserve.gov/disclaimer.htm) 12/27 확인. FL153167005.Q 가계·비영리기관 증권사 마진계좌 부채(SEC FOCUS/FOGS 마진대출 및 기타 채권에서 국내외 헤지펀드 추정분 차감), 분기말·비계절조정·USD 백만. 연준 자체 산출 공식 추정 통계, FINRA 월말 전체 고객 차변잔고 아님. FINRA 원자료/전재/자동저장 제한 유지, 원래 기준선 적용 금지. 권리/정의 확인된 공식 대안으로만 분류.
- [Board 공식 CSV release archive](https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip) 12/10 발표 실제 archive의 지정 table/고유 data dictionary 행만 검증·선별. 기존 동일 series/항목 후보 0, 보호 exact history 0. 최근 관측 기준 3년 비교 시작점 포함 2023-09-30~2026-09-30 분기말 13행, 결측 0. 기존 공통 개인 research_reference CAS append 1문서, 별도 exact JSONB readback 1; 스키마/권한/RLS/기존 데이터 불변. 원천 원본 bytes SHA256·선택 행 해시·조회시각·발표판·정의·estimated·modelEligible false 저장. 개별 수치 및 SQL은 GitHub에 보존하지 않음. 최초 가용시각/point-in-time 미확인.
- 신규 z1-margin 정기 경로 및 offline parser, exact 분기말·정의/출처·해시·공표일 검증, 신규/정정판만 append, 기존 동일값 skip. 공통 private projector에서 분기 빈 구간 차단 및 1일/1주/1개월 불가, 6개월(2026-03-31), 1년(2025-09-30), 3년(2023-09-30) 정확 기준점 검증. 실제 저장 payload 합성 owner projector 13행/coverage true, 전체 local 회귀 181/181 및 실제 payload 합성 DOM 1/1, 실계정/실기기 미검증. 원천 zip/current 링크는 실제 출처이며 발표판 dated HTML 병기. 차기 [공식 Z.1 발표 일정](https://www.federalreserve.gov/releases/z1/) 2027-03-11 12:00 ET로 확인(일정 변경 가능, 실제 발표만 수집). 정기 예약 연결 확인은 후속 기록.
- 12/27 6번째 V2 수동 점검판은 선행 5판 불변. 누적 저장 확인 24(이 배치 신규 1), 재사용 5, 동일 1, 미공표 1, 적합 보도 없음 1, 권리 보류 6, 정의 보류 4, H.4.1 실패 4, VIX 오프라인 1, 온라인 46/주의 15. 실제 자동 실행 성공 아님.
- 현재 35/47 값 경로 연결(기존6/정기19/보도·독립 추정 대안10), 12 미수집, 22 정기 원천 보류(보도/추정 10 포함), 실제 계정 32/실환경 59/등록 59/59·완전 수용 0/59. 직접 FINRA 원천은 계속 보류. 다음: 기존 단일 07:30 일정에 Z.1 정기 계약 반영, 첫 12/28 07:30 실행 근거, 적격 신규 보도·원천, D08 실대조. 2.5/TEST/main/실발송/결제·자격증명·권한·공유 변경 없음.

## 배치 78 · B77 기존 예약 반영 확인 (2026-12-27 KST)
- B77 [1b8a556](https://github.com/whsmac/investlab-test-pages/commit/1b8a55611dc5b5b477d65178cdf0f0727e115d65) 개발 branch 반영 후 기존 단일 07:30 KST task에 연준 Z.1 13행 보존(재수집 금지), 공식 신규 분기 발표만 확인/새 판 후보 exact history CAS, FINRA 직접/보간 금지, 정의/권리/실패 보류 조건 추가. 별도 예약 조회에서 본문 exact 일치, 일정 동일 active true, next 2026-12-28 07:30 KST, last null 확인. 신규 예약·강제 실행 없음. 35/47 연결·12 미수집·22 정기 원천 보류, 32 실계정·59 실환경·0 수용. 자동 첫 실행 결과 미확인, 실대조 미실시, 2.5/TEST/main/실제 발송/비용·권한·자격증명 변경 없음.

## 배치 79 · ECOS DRAM·플래시메모리 월간 생산자물가지수 대안 (2026-12-27 KST)
- 시작 HEAD 48eb1f5(B78). 기존 저장 후보 0. [ECOS 통계정보이용지침](https://ecos.bok.or.kr/mobile/index.html) 12/27 확인: 한국은행 작성 통계는 출처 명시하여 자유 이용·가공·재배포 가능, 왜곡 금지; 기존 개인 보존/공유 확대 금지 유지. [2026-11 생산자물가 보도자료](https://www.bok.or.kr/portal/bbs/B0000501/view.do?menuNo=201263&nttId=11068050) 2026-12-22 발표, 첨부 XLSX에는 두 개별 품목 없음(미저장). KOSIS DT_404Y016 목록은 확인했으나 통계표가 홈으로 전환되어 실제 수치 읽지 않음. [ECOS 통계검색](https://ecos.bok.or.kr/#/SearchStat) 공식 4.1.1.3 생산자물가지수(품목별)/404Y016, DRAM·플래시메모리 두 품목 원자료(2020=100, 월간) 선택 및 2023-11~2026-11 원표 CSV 2행×37월 다운로드, 2026-12-22 자료갱신일 및 2026-11 p) 명시. 이전 36개월 확정, 최신 한 달 잠정(익월 확정). 개별 품목 통계 유의성 한계 고지. ECOS URL 복사 UI는 완료 표시했으나 clipboard 값 미확보; 검증된 검색 URL 및 정확 통계표/품목 ID로 출처 제공. ECOS 직접 공개 브라우저 원표 이용, API 키 등록/변경 없음. TrendForce 직접 원표/재전재/크롤러 제한과 서버 DRAM·SSD 계약가격/재고 보류 유지.
- 두 항목 보호 exact history 0씩, 선정 동일 원천 CSV SHA256 및 각 row hash, 신규 37행씩 2문서(74행) 기존 개인 research_reference CAS append·독립 exact JSONB readback 2/2. 기준월/공표판/조회일/원본/잠정·확정 및 출처 보존, modelEligible/최초가용 false. 기존 표·RLS·권한·스키마 수정 없음. 원표 수치/개인 identity/SQL은 GitHub 미보존.
- 신규 bok-memory-ppi 정기 route 두 항목, 공개 원표 전용 parser 검증(표명·품목·2020=100/원자료·월 연속성·최신 p/과거 final, original CSV hash), 기존 monthly history CAS에서 잠정→확정 변화도 신규 판본 보존, 같은 값·상태는 skip. KST 공표일 due gate(ET가 전날이어도 KST 신규 공표 확인). 실제 [2027년 1~3월 공표일정](https://www.bok.or.kr/static/jslibrary/pdfjs/viewer.html?file=%2FfileSrc%2Fportal%2F420312a44c3c423f879eea66f077984f%2F2%2F30a92c44150d4fc8ad6d42d856f93565.pdf) 차기 예정 2027-01-20 06:00 KST, 공표 예정일 자체는 수집 증거 아님. 별도 기존 승인 범위 외 credential/등록 금지. 실제 새 공표 및 서비스 이용 가능 확인 시 공개 ECOS UI 지정 두 품목, 필요 기준월만 다운로드; 원표 접근 실패/권리·정의 변경은 기록.
- 실제 저장 payload 공통 projector 두 항목 37행, 1m/6m/1y/3y 정확 시작 기준월·월간 공백 판정, 1d/1w 불가, 최신 잠정 표시와 2020=100 단위, 달러 현물/계약가격 및 SSD와 혼용 금지. 실제 payload 합성 전체 앱 DOM 1/1, 로컬 회귀 182/182 및 최종 KST gate 표적 18/18. D08/트래커 실제 비교 미검증. 12/27 7번째 V2 수동 점검판 보존: 누적 저장 확인 26(이번 신규 2), 재사용 5, 동일 1, 미공표 1, 적합 보도 없음 1, 권리 4, 정의 4, 실패 4, VIX 오프라인 1, 온라인 46/주의 13. 이전 6개 판 불변.
- 37/47 값 연결(기존6/정기21/독립 보도·추정10), 10 미수집, 20 직접 정기 원천 보류(보도·추정 10 포함), 34 실계정/59 실환경/등록 59/59·0 완전 패리티. 기존 07:30 예약 연동 후 첫 실제 자동수집 결과·H.4.1 실패 4개·새 적격 보도·D08 실대조 확인. 2.5/TEST/main/실발송/결제·자격증명·권한·공유 변경 없음.
- 최종 단일 경로 guard: 두 품목 기존 공용 scalar/legacy snapshot 투영 제외, 해당 공식 개인 route 외 중복 읽기 방지. 최종 전체 182/182 및 이후 표적 scalar/provenance 7/7, 실패 0.

## 배치 80 · B79 기존 예약 반영 확인 (2026-12-27 KST)
- B79 [c12ff41](https://github.com/whsmac/investlab-test-pages/commit/c12ff4130fa49d3cf9f44e6a30a3ec2ce6c98f4b) 개발 branch 실제 HEAD 확인 후 기존 단일 07:30 KST task 본문에 ECOS 2개 공식 월간 대안(각 37행 보존), KST 실제 공표일 gate, 신규 및 직전 잠정 정정 기간만 조회, 잠정→확정 append·독립 exact readback, TrendForce/계약가격과 구분, 권리/정의/접근 실패 보류 및 기존 이력 재수집 금지 조건 추가. 별도 조회 본문 exact 일치, 일정 동일, active true, next 2026-12-28 07:30 KST, last null. 신규 예약/즉시 실행 0; 실제 자동 실행 성공 미검증. 다음 공표 예정 2027-01-20 06:00 KST이며 실제 공표 확인 전 재다운로드 금지.
- 현재 37/47 값 연결(6 재사용/21 정기/10 보도·추정), 10 미수집, 20 직접 정기 원천 보류(보도/추정 연결 10 포함), 등록 59/59, 34 실계정·59 실환경 대기, 실수용 0/59. 소규모 합성/실제 payload 검증은 실계정 검증으로 계산하지 않음. 다음: 첫 자동 수집 실제 결과와 47일일 상태 근거, H.4.1 신규판 실패 4개 우선, 적격 새 자료 및 D08 실대조. 2.5/TEST/main/실제 발송/결제·자격증명·권한·공유 변경 없음.

## 배치 81 · H.4.1 휴일 미공표 정정 · 실제 신규판 저장 사전 가드 (2026-12-27 KST)
- 시작 HEAD [e589326](https://github.com/whsmac/investlab-test-pages/commit/e5893268292f6ff8a3240301bf3cfca478f3d285); 07:30 KST 단일 예약 active, next 12/28 07:30, last null 확인. [연준 2026년 12월 공표 달력](https://www.federalreserve.gov/newsevents/2026-december.htm) 실제 휴무 공지 및 H.4.1 12/3·10·17·28·31 16:30 ET 확인. 12/24 휴무 → 12/28 16:30 ET = 12/29 06:30 KST. [H.4.1 최신 공식 release dates](https://www.federalreserve.gov/releases/h41/) 최신 12/17, 신규 12/23 관측판 미공표. 12/24 404는 실제 당시 접근 확인 결과이나 수집 장애로 분류한 것은 부정확. 기존 보관 12/16 관측 그대로. 12/28 첫 예약 시각은 아직 미공표, 12/29 07:30에 12/28 날짜판 실제 발표로 확인 예정. 예정 일정 자체를 실제 자료/공표시각/최초가용 증거로 삼지 않음.
- 기존 recurring 404 이벤트(날짜만, 12/24, 원천 미확인) 불변 및 같은 날 정정 검토 UTC 시각 있는 exact calendar event append. 정확한 원래 404만 supersede; 새 실제 실패/성공, 다른 group·시리즈 및 이전 기준시각의 조회 유효. 예정시각 전 미공표/경과 후 '공표 확인 대기'·별도 정확한 실제 수집 증거. H.4.1 카드의 과거 미확인 설명도 날짜 상태와 구분. [1월 공식 달력](https://www.federalreserve.gov/newsevents/2027-january.htm) 1/7·14·21·28 16:30 ET 사전 확인, December/January 명시 일정 모듈; 요일 추정으로 가짜 발표 생성 금지, 예정시각 이후 기존 확인된 releaseId보다 최신인 확인 가능 일정만 오래된 순으로 due, 기존 미처리 일정 유지. 다음 공식 달력 검토 범위 이후에 새 달력 확인 필요.
- [공식 12/17 페이지 표 1/5](https://www.federalreserve.gov/releases/h41/Current/) 구조 확인: Table 1 Wednesday 열의 U.S. Treasury securities, Reserve balances with Federal Reserve Banks, U.S. Treasury, General Account; Table 5 동일 Wednesday 열 Total assets 및 Treasury·Other deposits held by depository institutions·TGA 교차일치. 사전 신규판 selected snapshot 검증 모듈·기존 CAS runner 적용: 공식 dated URL, 발표/관측 기준일, 주간 수요일, single source, Millions of dollars, 정확 행·열·정수·중복/공통 표 교차검증, 네 항목 동일 normalized-selected-rows hash, sourcePublishedOn===releaseId, 확정 달력에서 발표 예정시각 미경과/휴일 거부. 원표는 반복 저장하지 않음; 이후 신규 발표 때 실제 화면 검증·보관·독립 재조회 필요. 합성 테스트이며 신규판/실계정 성공 아님.
- 12/27 8번째 V2 일일판은 전 7판 보존 및 H.4.1 네 결과만 failed→not-due 정정, 다른 43개 상태·증거 동일(같은 날 누적 근거, 재수집/재검증 성공 아님). 누적 저장 확인 26/기존 재사용 5/동일 1/미공표 및 휴장 5/적격보도 없음 1/권리 보류 4/정의 보류 4/실패 0/오프라인 1, 온라인 46·주의 9. 신규 DB 쓰기/스키마·권한 변경 0.
- 남은 후보 [NQ InsiderFinance](https://www.insiderfinance.io/stock-futures), [Moby](https://moby.co/commodities/markets/NQUSD) 동시간 3월물 last/delayed 상이·정산가/이용조건 미확인. [ICE/FRED HY](https://fred.stlouisfed.org/graph/?g=1I6Jf) 서면 허가 없는 복제 금지, top-level data 내부 이용; [NY Fed CMDI](https://www.newyorkfed.org/research/policy/cmdi) 다른 복합 시장기능 지표 및 [연준 FSR](https://www.federalreserve.gov/publications/files/financial-stability-report-20261113.pdf) ICE 인용 OAS·광범위 EBP/GZ 구분. 기존 CDX HY 등가 spread 이미 별도 지표로 저장, 중복 또는 다른 정의로 미수집 지표 채우지 않음. 값 저장 0.
- 전체 phase15 local 회귀 186/186 실패 0(신규 calendar due/일일 과거판/정정 경계/교차표 가드 4 테스트 포함). 실제 37/47 연결(6/21/10), 10 미수집, 20 직접 정기 원천 보류, 34 실계정·59 실환경, 등록 59/59·완전 패리티 0/59. 기존 예약 본문에 새 달력 및 선택 검증 계약 반영 예정(별도 verified record). 2.5/TEST/main/실발송/결제·자격증명·권한·공유 변경 없음.

## 배치 82 · B81 기존 자동화 공표일 정정 계약 반영 확인 (2026-12-27 KST)
- B81 [2bdddb3](https://github.com/whsmac/investlab-test-pages/commit/2bdddb3c32a2329655197e7c29b78c24581c6221) 실제 개발 branch HEAD 확인. 기존 단일 07:30 task 본문에 기존 H.4.1 12/24 실패 재시도 지시를 정정, 12/28 07:30 KST 미공표 처리 및 12/29 07:30 이후 실제 12/28 날짜판/12/23 수요일·Table 1/5 동일 raw row 검증·네 item CAS/독립 exact readback, 공표 예정시각·권리/정의 확인, 다음 공식 달력·과거 미처리 releaseId 확인 조건 반영. 다른 독립 지표 작업 계속. 별도 예약 조회 본문 exact 일치, 동일 일정, active true, next 2026-12-28 07:30 KST, last null. 새 예약/즉시 실행 0; 자동 실행 성공 주장은 하지 않음.
- 신규 DB 저장 0, 37/47 연결(6/21/10), 미수집 10, 직접 정기 원천 보류 20, 12/27 최신 일일판 실패 0/미공표·휴장 5/주의 9, 34 실계정·59 실환경·등록 59/59·완전 수용 0/59. 12/28 최초 자동 실제 결과 및 이후 H.4.1 실제 신규 공표·적격 보도/원천, D08 별도 확인. 2.5/TEST/main/실제 발송/결제·자격증명·권한·공유 변경 없음.

## 배치 83 · 매수 주체 3개 Z.1 공식 분기 대안 확보 / 미수집 7개 원인 확정 (2026-12-27 KST)
- 시작 HEAD [3f651c2](https://github.com/whsmac/investlab-test-pages/commit/3f651c2de91c9dc82c4a4898e07d2eb9116158f8), B82 최신 branch 확인. 기존 승인/개인연구 환경, 47개 점검 및 자료 공표주기별 신규판 수집 기준. Hansuk 요청에 따라 확보 불가·원본 미확보·공식 대안 분리. 원 트래커 일간 골드만/JPM 매수 추정치에 대한 명시적 권리 및 정확한 근거 미확보, 조건부 전망/모델 포지션/연말 예상 주문을 실현 순매수로 변환하지 않음.
- [연준 Z.1 공식 2026-12-10 2026Q3 발표](https://www.federalreserve.gov/releases/z1/default.htm), [가계 S1M.t 32](https://www.federalreserve.gov/releases/z1/20261210/html/S1M_t.htm), [공공·민간 연기금 S129.t 16](https://www.federalreserve.gov/releases/z1/20261210/html/S129_t.htm), [국내 금융부문 S12.t 24](https://www.federalreserve.gov/releases/z1/20261210/html/S12_t.htm), [연준 이용고지](https://www.federalreserve.gov/disclaimer.htm) 및 공식 ZIP data_dictionary exact series·line·USD million SAAR 및 HTML 반올림 최신 2026Q3 교차 확인. 주식 순취득(보유잔액 및 평가이익 아님), 공식 추정 분기 대안. 국내 금융부문에 연기금 포함, 합산 금지, 가계·비영리 잔차 통계 개인 거래자만 아님. 트래커 일간 값·정확 정의와 다름을 표시. 최초가용 시간 추정 금지. 다음 Z.1 공표 예정 2027-03-11 12:00 ET.
- 기존 범위 확인: 세 id/원천 exact history 보호 true, 기존 keys/관측 0 각각. 한 번의 공식 ZIP 확보에서 3개 distinct 누락 시리즈 2023-09-30~2026-09-30 13분기씩 (39행) 선택, 기존 보존 마진 시리즈 재수집·저장 0. 기존 개인 research_reference SERIALIZABLE CAS 각각 insert 1, 독립 exact JSONB readback 각각 1(3/3); 스키마/RLS/owner/권한 변경 0. 원판 signed SAAR 값 그대로 Supabase에 보존; 세 receipt와 archive hash만 GitHub. 개인 임시 selected rows/plan 및 fixture 삭제. 공식 공개 원본 ZIP은 브라우저 읽기전용 임시 다운로드(저장소 미포함). 기존 Z.1 archive 그룹 유지, 다음 공표판 단일 다운로드·기존 마진 및 3가지 신규/정정판만.
- 정확한 분기 좌표·signed 정수·원표/표 정의/권리 및 receipt 검증, 원값 ÷4 계절조정 분기값 projection, 6개월/1년/3년 정확 연속 분기 누적만; 1일/1주/1개월 및 미실측 구간 차단, 차트 독립 점·추정 표시. 기존 8개 일일판 손대지 않고 9번째 판 append. 46 온라인 체크·1 offline·29개 누적 저장 확인·5 재사용·1 동일·5 미공표·4 권리·2 정의·실패 0·주의 6. 전체 Node phase15 187/187, 실제 저장 payload(독립 exact readback 일치) 기반 합성 owner 앱 DOM 1/1 통과; 실제 인증/실기기 아님.
- **현재 40/47 연결(6 기존/24 정기/10 개별 독립 보도/추정), 7 미수집**: NQ 선물(정산/연속물과 이용권), ICE HY OAS(재생산 허가), VIX(오프라인 제한), 알고리즘 순매수(당일 정확 정의/원천 및 권리), SOX forward P/E(라이선스·API 예외 없음), SP500 및 NDX 성장/순이익률(차트 권리와 완전한 정의/구성). [항목별 사유와 재개 조건](./phase15-held-source-review-20261227.md). 기존 직접 정기 원천 보류 17(개별 보도 보관 10 포함), 원 트래커 일간 개인/연기금/기관은 대안 연결에도 원자료 미확보. 현재 등록 59/59, 실계정 37·실환경 59 보류, 실제 패리티 0/59. 첫 12/28 07:30 KST 자동 결과 미확인; 기존 단일 예약 B83 동기화 후 별도 확인. 2.5/TEST/main/실발송/자격증명·권한·결제·공유 변경 없음.

## 배치 84 · B83 기존 자동수집 예약 반영 확인 (2026-12-27 KST)
- B83 [e88e367](https://github.com/whsmac/investlab-test-pages/commit/e88e36796f74161a24065c9cfb73bce2841cf380) 개발 branch 반영 확인. 기존 단일 07:30 일일 공식 수집 예약 prompt에 최신 40/47, 7 미수집, 17 원천 보류, Z.1 동일 그룹 4종 공유 archive·정확 시리즈/정의/분기/SAAR gate·기존 13분기 3종 중복 금지·2027-03-11 다음 예정 공표와 실제 신규판 확인·CAS/독립 readback/정정 append 계약 반영. 기존 H.4.1 B81 일정 정정 유지. 별도 예약 읽기로 prompt exact 일치, 동일 DAILY schedule/활성 true/next 2026-12-28 07:30 KST/last null 확인. 추가 예약 0, 강제 실행 0, 신규 DB 쓰기 0. 자동 실행 완료는 아직 아님.
- B83 로컬 187/187 + 실제 보존 payload 합성 앱 DOM 1/1, 등록 59/59·실계정 37·실환경 59·실패리티 수용 0/59. 남은 미수집 7개 원천/권리/정의 관련 조건 명시: [보류 근거](./phase15-held-source-review-20261227.md). 원래 일간 3개 매수 추정 불확실 유지. 현재 확인 가능한 공식 분기 대안/사전 구현을 배치로 마무리; 새로운 적격 공표 또는 단일 보도 및 최초 실자동 실행 결과, 실제 계정·사용환경 실대조가 다음 판정 조건. 2.5/TEST/main/실발송/비용·자격증명·권한·공유 변경 금지 유지.

## 배치 85 · 공식 공표판 개별 저장 단위 체크포인트 (2026-12-27 KST)
- 시작 HEAD [20f8e70](https://github.com/whsmac/investlab-test-pages/commit/20f8e706138c05e580a7ba3772cd1eb15218f50f). 기존 1.5 정기 수집 24종 / 13그룹 / 28개 series·variant 저장 단위(2026-12-27 [정기 경로](../src/market/phase15-recurring-policy.mjs), [1회 exact readback](../src/market/phase15-official-gap-keys.mjs), [정기 exact readback](../src/market/phase15-recurring-receipts.mjs))를 재사용하여 공표 그룹의 체크포인트를 저장 단위별로 산출. 일부 행/지표/SA·NSA만 확인된 경우 전체 최신판 처리로 오판 방지; 최초 예약 시각을 기준으로 재현한 H.4.1 12/17, PCE 12/23, Treasury 12/24, Z.1 12/10, BOK 12/22. BLS CPI/PPI의 일부 원 1회 receipt는 11월 관측만 있고 실제 공표일은 null: 가상의 공표일을 부여하지 않고 기존판 확인 상태 유지. 공표일과 관측일을 분리하며 체크포인트는 연속 이력 완전성·실계정 현재 DB 읽기 증거가 아님.
- [계획기](../src/market/phase15-recurring-checkpoint.mjs), [CLI](../scripts/prepare-phase15-recurring-checkpoint.mjs): 실제 공표/관측 메타데이터 확인 후에만 미확인 단위 비교 계획, 동일판 근거·부분판·구판 누락 검토·이후 실패/정의 변경·범위 불일치 및 구 BLS 기준판 확인을 구분. 원천별 승인 URL/날짜 범위, timestamp, exact receipt 검증 재사용. 정확한 unchanged는 해당 item+variant·선행 보존 근거·실제 비교 이벤트 필요; 새 관측일 생성 금지. 일괄 재수집이나 DB 쓰기/조회 기능 없음. 실제 자동 실행에서 기존 기록과 대조하는 지시 반영은 후속 B86로 분리. 기존 예약의 최초 실행 및 실제 저장 성공으로 세지 않음.
- 합성 체크포인트 신규 8/8, 전체 phase15 local 195/195 실패 0(최종 특정 H.4.1 calendar supersession 범위 축소 후 대상 8/8 추가 확인). 기존 40/47 값 연결(6/24/10), 7 미수집, 17 직접 정기 경로 보류, 등록 59/59·실계정 37·실환경 59·실패리티 0/59 유지. 새 값 수집/DB 쓰기 0. 남은 7종 중 SOX/성장·마진 등 좁은 후보 재확인은 [근거](./phase15-held-source-review-20261227.md#b85--추가-후보-확인) 참고. 기존 개인 연구 범위, 2.5/TEST/main/실발송/비용·자격증명·권한·공유 변경 금지 유지.

## 배치 86 · 기존 단일 예약의 B85 실행 계약 반영 (2026-12-27 KST)
- B85 [26fd2c2](https://github.com/whsmac/investlab-test-pages/commit/26fd2c2d7e61a79b3448435bf532b60f07858d50) 적용 확인. 기존 단일 자동수집 task에 28개 개별 저장 단위별 공표판 확인/실패·충돌/역사 누락 검토, 공통 원천 1회 비교 및 기존 보관본 우선, 실제 공표 확인 전 수집 금지, exact lane unchanged event, 실행 전후 체크포인트 점검 절차 추가. 별도 task 조회로 prompt exact 일치, schedule 동일(Asia/Seoul DAILY), 활성 true, next 2026-12-28 07:30 KST, last null/last run 없음 확인. 새 예약·강제 실행·신규 DB 쓰기 0. 실제 첫 실행의 성공은 아직 미검증.
- B85~86의 1.5 개발 판단: 195/195 local, 등록 59/59, 값 연결 40/47(기존 6·정기 24·개별 사실 10), 미수집 7/47, 17 직접 정기 원천 보류, 실제 계정 37/실환경 59·수용 0/59. B85 후보 재검토로 추가 입수 가능 원천 미확인. 현재 새 실제 공표·보도나 승인/정의/실환경 증거를 기다리지 않고 수행할 추가 핵심 기능 보완은 이번 배치까지 확인; 중복 테스트/기록만 반복하며 완료 수치 증가시키지 않음. 이후 첫 예약 실제 결과, lane별 보관 근거 및 일일 대장 검증, 새 적격 원천, D08·형님 tracker 나란히 비교. 기존 1.5 범위 및 금지사항 유지.

## 배치 87 · 첫 예약 실행·보관 근거 교차 감사 (2026-12-28 KST)
- 시작 HEAD [9766f47](https://github.com/whsmac/investlab-test-pages/commit/9766f47f63d553924b021e7c499115e43baa5fdf). 12/28 00:19 KST 실제 기존 단일 task 조회: active true, next 12/28 07:30 KST, last null, run history 0, latest result null. GitHub HEAD 불변. 최초 실제 실행 전이므로 12/27 9번째 V2 수동판을 자동 성공으로 세지 않음. 새 공표판/판정 변경 근거 없음.
- [실행 감사 모듈](../src/market/phase15-scheduled-audit.mjs), [CLI](../scripts/audit-phase15-scheduled-run.mjs) 구현. 실제 scheduler 기록의 scheduled_for/started_at/completed_at/recorded_status와 실행 결과가 지목한 정확한 후속 V2 일일대장 completedAt 및 independently fetched GitHub commit SHA를 대조. 같은 날짜 수동판/실행 범위 이전 수집 receipt·결과 참조 없는 완료 메시지·부분 판/실패·누락을 구별. 실제 실행 시간대 수집 receipt가 있어도 쓰기 주체/현재 DB readback/실계정 패리티를 자동 판정하지 않음. 47개 일일대장(온라인 46/오프라인 1), 문서 수와 지표 수, 신규 저장 일치·전후 불일치, 새 confirmed group lanes 및 수집 실패·미점검을 분리. 예약 실행 결과가 없으면 waiting/run-missing 구별. CLI 실제 현 시각/공식 예약 메타데이터 입력 결과 waiting/not-verified/ledger null. 어떠한 자동 성공·DB 쓰기·신규 수집 없음.
- KST 12/28 넘어가자 기존 보도 fixture 1건 실패 발견(수시 시스템 시각을 과거 rightsCheckedOn과 비교). 테스트만 실제 과거 review date fixture로 고정하고 이후 날짜의 오래된 권리 근거 거부를 추가 검증. 운영 수집기의 기존 권리 당일 일치 및 CLI 실제 현재 날짜 gate 유지. 신규 감사 합성 7/7, 전체 phase15 202/202 실패 0, 최종 fixture 범위 순서 수정 후 대상 28/28 확인. [테스트](../tests/phase15-scheduled-audit.test.mjs). 실수집/실계정/실환경과 별개.
- 기존 40/47(6 reuse·24 recurring·10 독립 보도/추정), 7 미수집, 17 직접정기보류, 등록 59/59, 실계정 37·실환경 59·수용 0/59 불변. B83/B85 보류 사유 유지. 기존 예약 결과에 정확한 ledger completedAt/GitHub HEAD 참조를 요구하는 후속 조치 예정. 2.5/TEST/main/실발송/권한·자격증명·결제·공유 변경 금지 유지.

## 배치 88 · 첫 자동 실행 결과 증거 참조 계약 반영 (2026-12-28 KST)
- [B87 87d9c00](https://github.com/whsmac/investlab-test-pages/commit/87d9c0005f2755d67e3ea0e79580a79bfbc65c98) HEAD 확인. 기존 단일 task prompt에 실제 V2 일일대장 completedAt/정확 commit SHA/실제 확인된 공표 candidate/신규 지표와 판본 수 및 실패·미점검 분리 보고 지시 추가. 별도 task 조회에서 prompt exact/schedule unchanged/active true/next 2026-12-28 07:30 KST/last null/run history 0 및 last run null 확인. 추가 예약·강제 실행·DB 쓰기 없음.
- 현재 실제 실행 전이며 신규 수집/패리티 판정 증가 없음. B87 회귀 202/202, 데이터 연결 40/47, 미수집 7/47, 직접 정기 보류 17, 등록 59/59, 실계정 37·실환경 59·수용 0/59 그대로. 남은 필수 판정은 첫 실제 자동수집 결과 후 정확 ledger/receipt/실패/누락 감사 및 D08·실환경 검증, 적격 출처에 한한 추가 입수. 일정 대기 중 단순 반복 문서화·중복 재수집 금지. 2.5/TEST/main/실발송/권한·결제·자격증명·공유 변경 금지 유지.

## 배치 89 · 수집기·보관판·체크포인트 공표 식별자 계약 일치 (2026-12-28 KST)
- 시작 HEAD [6849480](https://github.com/whsmac/investlab-test-pages/commit/6849480f5e265b0dc38f85e278db409389b72c55). 12/28 00:49 KST 실제 기존 단일 task 조회 active true, next 12/28 07:30 KST, last null, run history 0. 예약 이전이며 새 자동 실행·신규 관측·실제 DB 쓰기/재조회 0.
- B85/B87 연동 점검에서 기존 writer의 BLS/미 재무부/FOMC releaseId 자유 문자열 및 UTC offset/시간형식 수용이 이후 checkpoint/receipt의 날짜·UTC 요구와 불일치할 수 있음을 발견. [공통 계약](../src/market/phase15-recurring-status.mjs)의 validRecurringUtc·recurringReleaseIdentity를 [writer](../scripts/prepare-phase15-recurring.mjs)와 readback metadata 판정에 적용: 공표 기반 그룹은 실제 YYYY-MM-DD releaseId=sourcePublishedOn, 정확한 관측기간·공식 URL; Treasury/FOMC 등 관측 기반은 후보 마지막 실제 날짜=releaseId, publishedOn null, 해당 원천 월/요청범위 일치. 저장 시 UTC Z canonical, 실제 KST 수집일 일치, 미래/무효 날짜 및 다른 식별자 차단. Cboe/권리/정의·실제 공표 확인·기존 범위 및 CAS gate 완화 없음.
- 실제 후보 전체와 실제 신규/정정으로 저장한 일부 행을 분리: 승인된 관측 기반 receipt의 last는 변경행만 포함하므로 verified releaseId까지 비교한 근거를 보존, 저장 관측 latestObservation은 별개. 과거 보강 행만 있으면 실제 최신 관측 증거 없을 때 coverage-review 유지(신규값/전체 성공 합성 금지). 1회 보관판의 기존 날짜/시계열/receipt 원본 불변.
- 현재 GitHub 정기 보관판 16/16 metadata validator 호환, 13 그룹 28 저장 단위 체크포인트 기존과 일치(BLS CPI/PPI publication 미확정 null 유지). 실제 DB 재읽기 검증 아님. 합성 regression 신규 2/2, 관련 55/55 및 전체 local 204/204 실패 0. 기존 fixture 중 공표 당월 BLS observation 및 실제 receipt schema 미기재를 정상 계약에 맞춰 수정; 운영 공표당월 차단 강화, 실제 원본값 없음. 관련 [수집기 테스트](../tests/phase15-recurring.test.mjs)·[checkpoint](../tests/phase15-recurring-checkpoint.test.mjs)·[실행 감사](../tests/phase15-scheduled-audit.test.mjs)·[갱신 대장](../tests/phase15-update-ledger.test.mjs).
- 40/47 값 연결(6 reuse/24 recurring/10 curated), 미수집 7/47, 직접 정기 원천 보류 17, 등록 59/59·실계정 37·실환경 59·실수용 0/59 유지. 더 이상 일정 대기 중 반복 확인·중복 수집·불필요 문서화하지 않는다. 기존 task가 최신 branch 계약을 읽도록 이미 지시되어 있어 새 예약/일정 변경/prompt 중복 보강 없이 07:30 실행 대기. 2.5/TEST/main/실발송/자격증명·권한·결제·공유 변경 금지.

## 배치 90 · 1단계 실제 기존 수집 우선 확인 및 VIX 사용자 범위 정정 (2026-12-28 KST)

- 시작 HEAD [c416b7e](https://github.com/whsmac/investlab-test-pages/commit/c416b7ea594ddfb185eef6d9b028880c4b9e5e10). Hansuk 기존 수집 우선 정정 및 VIX 개인 연구 온라인 승인. [실제 운영 main/pinned source, 보존 artifact, TEST 메타데이터, 7종 분류 및 공식 권리 근거](./phase15-phase1-reuse-inventory-20261228.md) 확인. 1단계 실제 동일 정의의 7개 정기 수집 경로 0, ^NDX 현물은 NQ=F 선물 아님; ^VIX도 호출 없음. TEST prices 6개 기업, 별도 FRED VIXCLS 1파일(1990-01-02~2026-12-08, 9636 records, NOT_CLEARED). 데이터 본문/개인 cache 읽기·재수집·재검증·DB 쓰기 0, 기존 파일/판본 및 rights 불변. 
- VIX Hansuk 온라인 승인 적용, 공급자 자동접근/온라인 DB·표시 권리와 구별. VXN 기존 범위 유지. [VIX 정책](../src/market/phase15-vix-policy.mjs), [출처 검토](../src/market/phase15-hold-source-review.mjs), [일일 점검](../src/market/phase15-daily-review.mjs), 카드/상태/검토표에서 기존 사용자 오프라인 보류를 실제 원천 이용조건 보류로 변경. 사람이 직접 Yahoo/Cboe/FRED 링크를 열 수 있고 자동 요청/새 값/차트 주입 금지. 12/27 9개 과거판 원본 보존. 미래 47개 점검은 6 기존/24 정기/17 web-review, VIX rights-hold 등 검토 상태 허용, 검증 없는 신규/동일 값·receipt·공표일 합성 거부. Muse 출처 6종 최신 링크·정의·권리 근거 반영. 실제 자동 실행 성공 증거 아님.
- 전체 local 205/205 실패 0(신규 VIX 일일 scope/historical regression 1개 포함). 합성 DOM 직접 링크/외부 자동 네트워크 요청 0(원래 fixture 읽기만)·VIX 값 격리·예전 기준선 20/30 그대로. 실제 값 연결 40/47(6/24/10), 미연결 7/47(6종 자료 미확보, VIX 별도 기존 보존본 이용권/최신 값 확인 대기), 직접 정기 보류 17, 등록 59/59, 실계정 37·실환경 59·완전 패리티 0/59. 07:30 기존 예약의 다음 실행 전, 실제 자동 결과 대기. 2.5/TEST/main/실발송/자격증명·권한·결제·공유 변경 금지.

## 배치 91 · B90 기존 단일 예약 적용 확인 (2026-12-28 KST)

- B90 [4758236](https://github.com/whsmac/investlab-test-pages/commit/4758236f689d94319eda8df9bfc3dacd07f2999f) 확인. 기존 단일 07:30 KST 예약의 본문에 B90 최우선 VIX 사용자 온라인 범위 정정, VXN 불변, 1단계 실제 기존 목록·VIXCLS 보존본 중복 금지·원천 이용조건 보류, 47개(6/24/17, offline 0) 점검 및 정확 일일 상태 계약 반영. 별도 task 조회에서 prompt exact, schedule unchanged(Asia/Seoul DAILY), active true, next 2026-12-28 07:30 KST, last null, run history 0 확인. 새 예약·강제 실행 없음.
- 12/28 Yahoo 공개 검색 색인 [^VIX history](https://finance.yahoo.com/quote/%5EVIX/history/?p=%5EVIX)에서 12/24 종가 단일 사실 확인. 원시 시계열 수집·저장·정기 원천 권리 전환되지 않았으며 값은 사용자 답변에 한해 출처와 별도 제공. 기존 40/47·7 미연결·17 정기 원천 보류·205/205 local·실계정 37·실환경 59·판정 0/59 불변. 실제 07:30 실행/결과 참조 대기. 2.5/TEST/main/실발송/권한·자격증명·결제·공유 변경 없음.

## 배치 92 · 개인 단일 전달/독립 보도 사실 7개 신규 저장·연결 (2026-12-28 KST)

- 시작 HEAD [7052b5c](https://github.com/whsmac/investlab-test-pages/commit/7052b5c80caaee15bc5d18d458305b710b4b57d4). Hansuk 07:30 이전 독립 작업 지시(기존 1단계 재사용/진짜 누락만). [B90 기존 목록 재사용·B92 상세 구분](./phase15-phase1-reuse-inventory-20261228.md#b92-최신-후속--0730-이전-독립-단일-사실-보관연결-2026-12-28). 직접 원표 scraping/제한된 원표 이력 수집 대신 사용자 제공 개별 숫자 사실·공개 독립 보도 단일 사실을 보관해 제공값과 공식값 구분. Yahoo NQ=F 12/24 일별 close와 Muse 전달값 차이 보존, eSignal old settlement 확인. Yahoo/Cboe/FRED 권리 및 기존 VIXCLS NOT_CLEARED 원본 불변. VIX 12/24 독립 시장 보도와 Yahoo 동일 단일 종가 대조 후 DB 연결. CTA 12/21 GS 1주 조건별 전망 3개(실제 순매수 아님), SP500 CY2027 매출 성장/마진 2개 전망, NDX CY2027 전달 성장만(원천 기준일/마진 null). HY/SOX 개별 사용자 전달값 보존. 원시 시계열 재수집/기존 보호 자료 변경 0.
- TEST 기존 research_reference 정확 기존 anchor 3판/단일 owner, RLS 및 FORCE RLS on, 중복 대상 0 확인. 단일 원자적 INSERT 7개, 다른 쿼리 exact readback payload/revision 7/7·동일 owner 1. 저장한 개별 사실/추정·기준일/출처·원천 비교·수집시각·판본만 보존. 값 GitHub 미기재(메타데이터 및 hash만). 데이터베이스 구조, 권한, 기존 파일, 기존 행, 공유범위 불변.
- [개별 사실 정책](../src/market/phase15-tracker-fact-policy.mjs)과 [owner exact receipt projection](../src/market/phase15-tracker-facts.mjs)·공통 private read 경로에 연결. VIX 검증된 보관판만 표시(임의 주입/가짜 날짜 차단), 20/30선 유지, VXN offline 불변. 4종 단일 관측점, CTA 및 성장/마진 3종은 개별 보고·전망 필드를 표시하고 기간 그래프·실제 순수급 합산을 하지 않는다. 실제 DB 이용권/시계열 확보와 개별 사실 보존을 구분. 새 12/28 수동 대장 6개 날짜 보존 확인, NDX 정의/기준일 미확인 1개, 이번 배치 미점검 40개(기존 9판 보존). 자동 07:30 실행 자료로 재분류 금지.
- 로컬 전체 회귀 208/208(신규 3개: 7개 private packet projection/주입 및 변경 hash/owner 차단/동일 기존 exact reader), 실제 계정 테스트 보류. 현재 카드 개인 보관 사실/값 연결 47/47(기존 연결 40 + 신규 7), 그중 기준일 확인 46/47, NDX 기준일 미확인 메모 1/47. 새로운 7종의 완전 시계열 확보 0/7, 직접 정기 원천 보류 17. 등록 59/59·실계정 44·실환경 59·실패리티 0/59. 실제 07:30 자동 실행 전, 스케줄 및 실행 횟수 변경 금지. 2.5/TEST/main/실발송/권한·자격증명·결제·공유 변경 없음.

## 배치 93 · 07:30 시간 게이트 및 스케줄러 조기 시작 메타데이터 구분 (2026-12-28 KST)

- B92 [2eafc01](https://github.com/whsmac/investlab-test-pages/commit/2eafc0128617e5909de9d2924b7e6865694d59c4) 실제 branch 반영 확인. 기존 단일 task 조회에서 active true, next 12/28 07:30 KST 그대로, run scheduled_for 12/28 07:30 KST, recorded_status in_progress, started_at 12/28 07:21:01.987 KST, completed_at null. 예약 시각 전에 준비/실행 시작 상태가 보고되나 실제 데이터 입수·결과시각 증거 없음. 실행 중이므로 task 본문·스케줄·상태 수정 요청 일체 미실행(새 예약/강제 실행 0). 기존 task가 최신 branch 읽도록 이미 지시되어 있음.
- [감사 모듈](../src/market/phase15-scheduled-audit.mjs) 시간 경계 강화: earlySchedulerStart 별도 표기, 증거 인정 창은 max(실제 시작, 예정 07:30). 예정 전 in_progress는 waiting-for-time-gate이고 예정 전 종료는 completed-before-time-gate(저장 판정 없음), 조기 시작이 있는 예정 후 종료는 attention. B92 07:21 개인 저장/07:23 수동 기록이 조기 시작 창에 겹쳐도 07:30 예약 결과 증거로 분류되지 않음. 이전 수동판·신규 날짜 미확인 메모 별도. 새 합성 회귀 1개 포함 전체 209/209 실패 0. 실제 실행·DB 신규 자동 결과 확인은 07:30 이후 실제 완료 증거가 있을 때만. 47/47 카드 값/메모, 기준일 확인 46/47, 17 직접 정기 원천 보류, 59/59 등록·실계정 44·실환경 59·실수용 0/59 유지. 2.5/TEST/main/실발송/권한·자격증명·비용·공유 변경 없음.

## 배치 94 · NDX 2027 전망 전달값 보강 출처 확인 (2026-12-28 KST)

- B93 [6cc07bc](https://github.com/whsmac/investlab-test-pages/commit/6cc07bcd633033e398451b647ed78699f579f29f). 12/28 별도 독립 [Longbridge 보도](https://longbridge.com/en/news/308283438)에서 12/4 기준 NDX CY2027 sell-side EPS 컨센서스 수치가 Muse 전달값과 일치(일회성 비영업 손익 제외 정의). ChartRow TTM 원문과 동일 출처/판본이 아니고 순이익률 근거는 아님. 기존 전달값·기존 원천 미확정 기준일·DB 문서 덮어쓰기/중복값 저장 없음. 카드에 별도 보강 기준일·정의·링크 추가(기존 private fact 해시/원천 기록 그대로). 독립 확인된 전망 근거이며 공식 tracker parity 또는 마진 확보로 세지 않음. 예약 시각/실행 횟수·진행 중인 예약 본문 변경 없이 유지.

## 배치 95 · 2026-12-28 일일 정기점검 실제 실행 메타데이터 (B66/B68/B85/B87/B90/B92~94)

- 시작 준비 HEAD [7052b5c](https://github.com/whsmac/investlab-test-pages/commit/7052b5c80caaee15bc5d18d458305b710b4b57d4), 진행 중 B92~94 추가 확인 후 이 append의 기준 [0136077](https://github.com/whsmac/investlab-test-pages/commit/0136077555e36fe11d1c6b56b55ddb619f401144). 초기 branch SHA별 파일과 local imports blob 일치, B92~94 변경분 최신 SHA로 재확인. Node 24/Python 3.12, 시작 단계의 B85 metadata checkpoint 24종/13그룹/28 lane; unresolved 0, CPI 4 및 전체 PPI 2 legacy publication null 보존. 초기 준비가 07:30 KST 이전 시작되었으므로 B93 시간 게이트까지 대기, 공식 발표 메타데이터 재확인/정상화 완료 UTC `2026-12-27T22:30:46.933Z` 이후 결과 append. 기존 12/27 9회 및 12/28 07:23 수동 V2판 불변. B92 수동 사전 보관 7건(날짜 6건·NDX 미확인 전달 메모 1)과 B94 별도 NDX 12/4 EPS 전망 보강 근거를 이번 신규 자동 저장으로 세지 않음. 스케줄러 완료의 독립 audit는 별도.
- 47개 정확 worklist(6 reuse/24 recurring/17 web-review) 정상화된 V2 stdout 1판: 기존 공용 재사용 5, 미공표/휴장/새 UTC 관측 미도래 31(24 정기+M2+6 web), 권리 보류 4(NQ/HY/VIX/SOX PE 직접), 정의 보류 4(CTA, S&P500/NDX 성장·마진, HBM 후보), 적격 신규 보도 없음 3(CNN F&G, SP500 선행 PE, GPU), 실패 0, 미점검 0, offline 0. 확인 47은 새 수치 47개 또는 원천 사용권 47개 확보가 아님. 신규 관측/정정판 0, 신규 M2 receipt 0, 새 브리핑 보관 0, Supabase 본문 조회/SQL/CAS/write/readback 0. 원판/관측값/개인 식별자/비공개 계정 변경 없음.
- [연준 12월 달력](https://www.federalreserve.gov/newsevents/2026-december.htm) 휴일 조정 확인 H.4.1 네 항목 12/28 16:30 ET(12/29 06:30 KST) 예정 전 not-due, 12/24 URL 재요청 0. [FOMC calendar](https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm) 및 실제 Board 정책 feed 최신 12/9, 기존 효력 12/10 이후 새 변경 확인 대상 없음. [Treasury](https://home.treasury.gov/) 최신 12/24 영업일, [NY Fed holiday schedule](https://www.newyorkfed.org/aboutthefed/holiday_schedule) 12/25 및 주말 휴무. SOFR 마지막 12/23, repo 12/24 판 이후 새 영업일 공표/운용 미도래, revision 신호 없음. 다음 영업일 실제 공표 확인 전 원자료 0. UTC 아직 12/27인 때 FNG/NDX 12/27 및 BTC 완료 12/26 판이 정확 최신 허용 관측일; API 재요청 0. NDX [라이선스](https://dollarliquidity.com/en/license) 독립 NDX CC BY 4.0 예외와 SOX 제한 유지.
- [BLS CPI](https://www.bls.gov/news.release/cpi.htm) 12/10 및 [PPI](https://www.bls.gov/news.release/ppi.htm) 12/15 실제 기존 11월 발표, 차기 CPI 1/13·PPI 1/14 ET 예정; 6 legacy lane의 관측월과 publication null 분리. [BEA](https://bea.gov/news/2026/personal-income-and-outlays-november-2026) 12/23 기존 11월 판, 차기 1/28 ET 예정; [Z.1](https://www.federalreserve.gov/releases/z1/default.htm) 12/10 Q3 기존 판, 3/11 예정; [한국은행 공보](https://www.bok.or.kr/portal/bbs/B0000501/view.do?menuNo=201264&nttId=11068050) 12/22 11월 잠정 기존 판, 1/20 예정. 실제 발표 메타데이터만 재확인. B85 --plan: 5 기존 공표 후보(UTC 확인 `2026-12-27T22:30:46.680Z`), 16 lane 중 10 already-evidenced, 6 baseline-review, compare-new-cycle 0, unresolved 0. 구판 실제 publication metadata를 영수증에 소급 삽입하지 않음. 원자료 BLS POST·BEA XLSX·Z1 ZIP·ECOS CSV·Treasury XML·데이터 API 신규 요청 0.
- B85 감사 입력 candidates (현재 실제 공표 확인된 기존 판 메타데이터; 신규 발표는 아님):
```json
[{"group":"cpi","cycle":"2026-12-10","observation":"2026-11","basis":"publication","confirmed":true,"confirmedAt":"2026-12-27T22:30:46.680Z","sourceUrl":"https://api.bls.gov/publicAPI/v1/timeseries/data/"},{"group":"ppi","cycle":"2026-12-15","observation":"2026-11","basis":"publication","confirmed":true,"confirmedAt":"2026-12-27T22:30:46.680Z","sourceUrl":"https://api.bls.gov/publicAPI/v1/timeseries/data/"},{"group":"pce","cycle":"2026-12-23","observation":"2026-11","basis":"publication","confirmed":true,"confirmedAt":"2026-12-27T22:30:46.680Z","sourceUrl":"https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx"},{"group":"z1-margin","cycle":"2026-12-10","observation":"2026-09-30","basis":"publication","confirmed":true,"confirmedAt":"2026-12-27T22:30:46.680Z","sourceUrl":"https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip"},{"group":"bok-memory-ppi","cycle":"2026-12-22","observation":"2026-11","basis":"publication","confirmed":true,"confirmedAt":"2026-12-27T22:30:46.680Z","sourceUrl":"https://ecos.bok.or.kr/#/SearchStat"}]
```
- 공용 1단계 현재 게시 경로 4파일을 읽되 날짜/생성일 메타데이터만 추출, SPX/NDX/US10Y/WTI/공용 FX 마지막 12/24(환율 primary 12/18, 기존 보조 12/24), 금 보조 12/24. 기존 1단계 수집기 호출/새 저장 0. 기존 M2 task 마지막 12/24 KST 결과 이후 새 실행 없음, 기존 12/22 exact receipt와 B32/원래 2단계 기록 확인, M2 원천과 보관값 재조회 없음; 신규 metadata append 0. CFTC 기존 별도 경로 불변.
- [NYSE holiday](https://www.nyse.com/trade/hours-calendars) 및 [Nasdaq holiday](https://www.nasdaq.com/market-activity/stock-market-holiday-schedule) 12/24 조기폐장, 12/25 휴장+주말: 다우/COMP/SOX/BTC ETF 기존 관측 12/24 유지. [irates credit](https://irates.today/credit.html), [about](https://irates.today/about.html) 실제 12/25 no prints, 공개 독립 집계 attribution 유지; CDX 두 항목 최신 12/24 기존 보관, 574행 역사 JSON 및 동일 관측 재요청 0. CNN [AktienCheck 12/25](https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026) 12/24 기존 보고 이후 적격 새 보고 없음; [Grant Bishop](https://grantbishop.com/answers/is-the-sp-500-overvalued) 최신 12/24 분석/12/23 종가 추정 그대로, [Aliteq](https://aliteq.com/gpu-prices) 12/27 보도도 12/25 기준, HBM 신규 검색 결과는 기존 동일 공급자/규격의 실제 새 관측 아닌 back-cast/제3자 원천 인용으로 보류. 기사/원표 내용 복제·저장 없음.
- VIX [Cboe](https://www.cboe.com/terms/), [Yahoo](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html?.intl=us&.lang=en-US), [FRED](https://fred.stlouisfed.org/legal/terms/) 공식 이용조건 직접 확인: 사용자 온라인 개인 연구 승인과 신규 자동 원표/DB 권리 구분, B92 별도 단일 보도값 보존판 불변, VXN 범위 외 offline 유지. NQ [CME license](https://www.cmegroup.com/market-data/license-data.html) 및 B92 연속물/정산 정의 차이, ICE/FRED 제한, SOX valuation 라이선스 유지. CTA [Hedgeweek](https://hedgeweek.com/news/hedge-funds-and-ctas-support-s-p-500-rebound-goldman-sachs-says)는 조건부 전망이지 신규 실제 일일 순매수 아님. S&P500 12/26 [EPS 전망 보도](https://www.marketwatch.com/story/the-s-p-500s-earnings-growth-runs-through-nvidia-and-micron-for-now-4d483bc0)는 요청 복수 성장/마진 판형 아님. NDX B94 [Longbridge](https://longbridge.com/en/news/308283438) 12/4 별도 EPS 전망 보강, ChartRow 원판의 마진/정확 기준일 여전히 미확인. 기존 보호된 수치/전망 7판 수정/재조회 없음.
- D07 Board 공식 [정책 RSS](https://www.federalreserve.gov/feeds/press_monetary.xml) / [연설 RSS](https://www.federalreserve.gov/feeds/speeches.xml) 각각 1회 실제 응답(07:22 KST 준비), Python parser 정상 15+15, 이전 12/27 discovery 최신 12/09 및 12/18 이후 신원 후보 0. 시간 게이트 이후 파싱된 metadata와 기존 discovery/receipt 다시 검토 완료, 2개 no-new-eligible 이벤트 append, 기존 원문/요약 재요청 0, 요약 신규 저장 0. 새 공식/M2/보도 receipt가 없어 사용자 요구대로 영향 원본/화면 연계 테스트 재실행하지 않음. V2 validator 및 B85 metadata checkpoint만 사용. 실제 사용자 계정/기기·트래커 나란히 대조 보류. 47/47 카드 값/전달 메모 연결, 그중 원천 날짜 확정 46/47(별도 NDX 보강 출처와 기존 미확인 마진 구별), 17 직접 정기 원천 보류, 59/59 등록, 실제 실수용 0/59; B92 실계정 44·실환경 59 대기. 2.5/TEST/main/실발송/권한·자격증명·비용·공유 변경 없음.


## 배치 96 · 첫 예약 실제 실행의 독립 메타데이터 감사 및 공표 확인 시간 경계 (2026-12-28 KST)

- 독립 task history 조회: 기존 단일 예약 active, 예정 UTC `2026-12-27T22:30:00Z` (12/28 07:30 KST), 실제 시작 `2026-12-27T22:21:01.986761Z`, 완료 `2026-12-27T22:33:09.905343Z`, recorded_status=completed; 차기 12/29 07:30 KST 유지. 예약/권한/실행 횟수 변경 없음. 독립 branch 및 GitHub commit 조회로 B95 [744cf0e](https://github.com/whsmac/investlab-test-pages/commit/744cf0e988cedbb4594a84950759f43280568aae) 확인, 그 SHA의 감사 CLI와 관련 local imports 원격 blob 일치 확인 후 실제 task 시간·B95 보고한 exact V2 completedAt/commit 및 실제 후보 5개를 투입. 감사 결과:
```json
{
  "scope": "scheduler and committed metadata only; not live DB, write attribution or tracker acceptance",
  "scheduledFor": "2026-12-27T22:30:00.000Z",
  "schedulerStatus": "completed",
  "startedAt": "2026-12-27T22:21:01.986Z",
  "earlySchedulerStart": true,
  "evidenceWindowStart": "2026-12-27T22:30:00.000Z",
  "completedAt": "2026-12-27T22:33:09.905Z",
  "checkedHead": "744cf0e988cedbb4594a84950759f43280568aae",
  "evidenceStatus": "attention",
  "ledger": {
    "checkedOn": "2026-12-28",
    "completedAt": "2026-12-27T22:30:46.933Z",
    "total": 47,
    "checked": 47,
    "offline": 0,
    "counts": {
      "new-observation": 0,
      "existing-reused": 5,
      "unchanged": 0,
      "not-due": 31,
      "no-report": 3,
      "rights-hold": 4,
      "definition-hold": 4,
      "failed": 0,
      "offline-only": 0,
      "not-checked": 0
    },
    "receiptDocumentsInWindow": 0,
    "receiptItemsInWindow": 0,
    "claimedNewItems": 0,
    "matchedClaimedItems": 0,
    "claimedOutsideRunOrUnverified": [],
    "storedItemsNotInLedger": []
  },
  "confirmedGroupsReviewed": 5,
  "pendingLanes": [
    {
      "group": "cpi",
      "cycle": "2026-12-10",
      "id": "cpi_headline",
      "variant": "NSA",
      "action": "baseline-review"
    },
    {
      "group": "cpi",
      "cycle": "2026-12-10",
      "id": "cpi_headline",
      "variant": "SA",
      "action": "baseline-review"
    },
    {
      "group": "cpi",
      "cycle": "2026-12-10",
      "id": "cpi_core",
      "variant": "NSA",
      "action": "baseline-review"
    },
    {
      "group": "cpi",
      "cycle": "2026-12-10",
      "id": "cpi_core",
      "variant": "SA",
      "action": "baseline-review"
    },
    {
      "group": "ppi",
      "cycle": "2026-12-15",
      "id": "ppi_headline",
      "variant": "NSA",
      "action": "baseline-review"
    },
    {
      "group": "ppi",
      "cycle": "2026-12-15",
      "id": "ppi_headline",
      "variant": "SA",
      "action": "baseline-review"
    }
  ],
  "auditIssues": [
    "scheduler-start-before-gate",
    "confirmed-release-lanes-need-review"
  ]
}
```
- 예약 증거 창은 07:30 KST부터. 07:30:46.933 KST의 V2 일일대장 정확 참조 47/47(새 관측 0·기존 재사용 5·미공표/휴장 등 31·적격 보도 없음 3·권리 보류 4·정의 보류 4·실패/미점검 0), 시간 창 신규 receipt 문서/항목 및 대장 신규 주장 각각 0, 불일치 0. B92 07:21~07:23 수동 7개 저장을 첫 자동 실행 성과에 포함하지 않음. 실제 task 완료와 committed metadata 일치 확인이지 새 DB 저장 또는 실사용 수용 검증이 아님.
- 감사 판정은 `attention` 유지: `scheduler-start-before-gate` 및 `confirmed-release-lanes-need-review`. 정확한 기존 checkpoint 메타데이터로 CPI 전체/근원 NSA/SA 4 lane 및 PPI 전체 NSA/SA 2 lane 모두 2026-11 관측 존재, legacy publication cycle null/unresolved 0. PPI 근원 두 lane은 12/15 정확 판본 근거 존재. 구 6 lane은 실제 공식 과거 발표일을 알더라도 보관 원판의 발표일 소급 확정 불가하므로 baseline-review 그대로 유지; 원자료·보관자료 재조회/수집·새 duplicate/receipt/이벤트 0. 다음 실제 신규 공표/명시 정정에서 기존 B85 lane 계획과 CAS 절차만 사용.
- B95 Board RSS 응답 자체는 07:22 준비 시간의 것이므로 07:30 이후 신규 공표 부재의 독립 증거로 확대하지 않음. 앞으로는 예정 전 시작 시 SHA/메타데이터/로컬 준비까지만 허용하고 실제 원천·보도/RSS 확인은 시간 게이트 이후로 제한([B96 후속 계약](./phase15-recurring-collection-20261227.md)). 이번 47개 대장 및 과거 discovery/receipt 불변; 재실행/반복 원천 요청 없음. 별도 감사의 코드 판정 및 시간 문제를 기록하며 누락한 신규 자료가 있다고 추정하지 않음.
- 신규 DB/원자료 접근 0, 신규 저장 0, 새 공식/M2/브리핑 판 없음으로 신규 연계 회귀 재실행 0(직전 개발 로컬 회귀 209/209는 B93 근거). 현재 47/47 값/전달 메모 연결(기준일 식별 46/47), 직접 정기 원천 보류 17, 등록 59/59, D08 실계정 44/실환경 59 대기, 실수용 0/59. 추가 적격 자료/신규 실제 판 또는 Hansuk D08 승인 없이는 기존 자료 반복 확인으로 진전 판정하지 않는다. 차기 H.4.1 12/29 06:30 KST 예정은 실제 발표 확인 후 07:30 기존 예약에서 처리. 2.5/TEST/main/실발송/비용·권한·자격증명·공유 변경 금지 유지.


## 배치 97 · D08 명시 승인 및 비배포 실제 검증 준비 (2026-12-28 KST)

- Hansuk 07:53 KST 승인: 실제 본인 계정·기기, 형님 트래커 59개 나란히 대조, 개인 지표/관심종목 저장·복원. [B96 988acec](https://github.com/whsmac/investlab-test-pages/commit/988acec7c83c094a800db77d4a6deb8e406b38cf) 기준 최신 HEAD/관련 파일·local imports 원격 blob 대조. D08 기존 승인 대기만 해제; 실제 성공 및 수용 판정은 기존 0/59. 42개 개인 지표 대상 + 관심종목/브리핑 별도=44 실제계정; 47+12=59 실제환경, 6 기준씩 354칸. [사용환경 및 증거 절차](./phase15-d08-execution-20261228.md).
- 실제 사전 화면 결함 2종 확인/수정: 시장 동향 개인 보관본 UI의 과거 10개 안내를 manifest ALL_PRIVATE_IDS 길이 42개로 동적 표시(전망/메모 및 대안 구별), D08 비배포 정확 `http://127.0.0.1:8765/market-trends.html`는 기존 공개 reader에 canonical Pages URL만 전달. 기존 HTTPS host/path/credential omit/redirect error 계약과 실제 owner reader, 원본 1단계·신규 수집기 및 저장 경로 그대로. 외부 임의 host, 포트, query 승인하지 않음. 대조표의 사용자 승인과 실제 미검증 상태 분리. 실제 브라우저 검증을 시도했으나 executor chromium wrapper만 있고 바이너리 없음(127); 클라우드 브라우저에는 새 탭만 존재, 비배포 Hansuk 기기/본인 세션/형님 원본 접근 경로 없음. 현 실제 브라우저·기기·계정 수용 증거 0. 관리자 SQL 조회/권한·계정 변경·실제 DB 쓰기 0. 기존 보관판/시계열 재수집 0.
- 영향 로컬 33/33, 전체 phase15 210/210 (신규 exact loopback 테스트 1, 유효하지 않은 origin 4종 요청 0, public 요청 fixture 5개 정확 기존 경로 및 no credentials; UI manifest 수 일치 및 비인증 fail closed). 합성 DOM/단위 테스트이며, 실제 CORS·로그인·RLS·실기기·실대조 성공이 아님. 47/47 카드 값/전달 메모, 기준일 46/47, 17 직접 정기 원천 보류, 정식 수용 0/59. 실제 검증 우선 절차는 본인 로컬 실행 HOME 직접 로그인, 시장동향 본인 자료 열기/해제·재열기 및 원장 관심목록 단일 경로 확인, 동일 기준일 형님 원본과 항목별 대조. 실제 자격증명/값/개인 식별자 수신·GitHub 보존 금지. 원천 적격성과 기존 07:30 예약 유지. TEST 배포/main/2.5/실발송/권한·자격증명·결제·공유 변경 없음.

## 배치 98 · D08 회사 Windows 전환 및 실원본 접근 확인 (2026-12-28 KST)

- B97 [e85de78](https://github.com/whsmac/investlab-test-pages/commit/e85de78e7c2c514623d0dda9ee570770850d4858) 이후 Hansuk 회사 Windows 작업 환경으로 전환 보고. 기존 연결 Chrome에서 실제 인증된 Muse 공유 '시장 지표 트래커' 공간을 읽기 전용으로 열어 원본 주요 13개 섹션 제목 및 실제 표시 구조 확인. 원본 접근 경로 확보(개인 공유 URL/내용/값 미보존), InvestLab 비배포 로컬 실행 및 본인 로그인은 미실시. 따라서 양쪽 동일 날짜 비교칸/실계정 검증 및 수용 판정 추가 0. 원본 작성·편집·관심목록 변경·실발송·수치 저장 없음.
- [D08 실행 안내](./phase15-d08-execution-20261228.md)에 Windows 기존 설치 확인 및 loopback 절차/사내망 제한 시 우회 금지 추가. 계정/실환경 미검증 44/59, 59 등록 및 수용 0/59, 이전 210/210 로컬 증거 그대로(이번 코드 및 데이터 변경 없음/재시험 0). TEST/main/2.5/실발송/비용·자격증명·권한·공유 변경 없음.


## 배치 99 · D08 실제 Windows 본인 계정/트래커 첫 대조 및 좁은 표시 수정 (2026-12-28 KST)

- 대상 B98 `efb49a0a23c3e8779def3fceb4926e829e38cbea` 실제 회사 Windows Chrome, Hansuk 직접 로그인, 비배포 loopback. 실제 42/42 개인 지표 연결(20 일부 자료)/해제·재열기 표시 대조 일치, Board 2/2 선택 자료, 관심목록 기존 원장 경로 가역 저장 2회(4→5→4 원래 순서 exact 실제 화면 readback), anonymous fail-closed 확인; 실제 다른 사용자·기기, 로그아웃/재로그인, 타 필드 독립 해시 미검증. 별도 신규 archival 쓰기/수집 0. 개인 값/식별자/트래커 비공개 URL 기록 금지.
- 59/59(47 지표+12 화면) 실제 렌더 존재 및 6 기간 선택, 47/47 원본 지표 존재, 10/12 원본 대응 화면 존재 수준, 날짜 표시 32 일치/14 차이/1 비교불가, 숫자 후보 9 일치/3 차이/2 직접 비교불가/33 미실시. 1년·3년 각 30/47 차트. 숫자/날짜 표시 일치가 공급자·정의·실수용을 뜻하지 않음. CDX 2 보관 이력 차트 미표시 및 기존 공개 FOMC 표본 읽기 실패(원인 미확정) 확인. 정확 항목 및 미검증 경계 [D08 실행 기록](./phase15-d08-execution-20261228.md).
- 표시 수정: exact 보호 CDX history 복원 성공에만 파생 일간 표시 주기, 기존 roll/공백/반올림 경계 및 변화 보류, 정기 원표 보류. FOMC는 exact D08 loopback에서만 기존 canonical 공개 읽기 실패 시 checkout 동일 승인 7표본 파일의 SHA-256 검사와 기존 투영기 재사용(정확 기존 blob 확인), 일반 origin/인증/권리 계약 유지. 로컬 phase15 212/212 통과, 수정판 Windows 실제 재검증 대기. 실제 데이터/권리/일정 변경 아님. 47/47 값/메모 연결, 17 직접 정기 보류, 354칸 전체 미완료·실수용 0/59. 기존 D08 승인 한정, 2.5/TEST 배포/main/실발송/모델/권한·자격증명·결제·공유 변경 없음.


## 배치 100 · B99 Windows 실환경 재검증 — 두 수정 미검증 (2026-12-28 KST)

- B99 판 서버 코드 표식 Hansuk True 보고, 실제 Chrome reload/새 탭/사용자 재접속·새로고침. 기존 개인 지표 42/42 실제 복원 및 마지막 표시 해제, 신규 수치/관심목록 쓰기 0. 1년 그래프 30/47, CDX 2 주기상 불가/공개 FOMC 읽기 실패 지속. 기존 canonical 원천만 리소스 목록에서 관찰, local fallback 미관찰; 실행 판본·원인 미확정. B99 로컬 212/212와 실제 수정판 미검증을 구분, 실패 기록 보존. 다음 exact 서버 파일 바이트와 no-cache loopback 검증. [D08 상세](./phase15-d08-execution-20261228.md). 정식 수용 0/59 및 권리/예약/배포·main·2.5/실발송 등 기존 범위 불변.


## 배치 101 · B99 두 수정 실제 Windows 재검증 완료(화면 한정) (2026-12-28 KST)

- B100 후 Hansuk 동일 B99 checkout no-cache loopback 재시작. 실제 로컬 고정 FOMC 표본 정상 표시, 로그인 후 42/42 연결·19 일부(기존 20)·23 완전 표시, FOMC 그래프 복원. CDX IG/HY 1년/3년 모두 파생 일간 차트, roll/공백·최종 반올림 경계 유지 및 변화값 보류, 각 장기 차트 32/47(기존 30). B99 실제 수정 결과 확인; 이전 실패 기록 보존, 캐시 원인 독립 확정/전체 코드 해시 검증 아님. 신규 코드/수집/DB 쓰기 없음.
- 실환경 원본 추가 부분 비교: 반도체 계약 표 양쪽 7행 21셀, 분기 좌표 6 일치·원본 가격 수치 11셀 InvestLab 미연결, 헤더 문구 1/3 일치; 시장 요약 문단 수 동일/링크 수 차이, 내용 동일성 미판정. 원본/본인 관심목록 4/4, 공통 티커 0, 개인 분리·변경 없음. 원본 heatmap 4 탭 존재, QQQ 실제 전환 iframe 조작 실패, 구성/수치 대조 미완료. 최종 개인 표시 및 목록 해제. [상세 D08](./phase15-d08-execution-20261228.md) — 354칸 전체 미완료·실수용 0/59, 타계정/다른 기기 및 실제 로그아웃·재로그인 미검증. 17 직접 정기 원천 보류, 기존 권리/스케줄·금지 경계 유지.


## 배치 102 · D08 기존 실제 증거 59개×6 기준 연결, 신규 실환경 미실시 (2026-12-28 KST)

- B101 최신 HEAD 확인. 회사 PC originating connected browser context 현재 미연결, 새 실제 화면/계정/트래커 검증 및 원천 재요청·DB 쓰기 0. 기존 B99~B101 기록만 [정확 59개 불변 전사 JSON](./phase15-d08-evidence-20261228.json)과 `tools/phase15-d08-evidence.mjs`로 연결. 고정 fingerprint·코드/키/ID 검증, 원문/값/개인 식별자 없음. review-plan의 공식 354칸·대장 수용 판정은 기존 그대로, CLI에 별도 과거 부분 근거 출력. 기존 실제 근거 포함 213칸/미기록 141칸(부재·불일치 포함, 실대조 완료율 아님), 0/59 수용. [D08 상세 및 우선 큐](./phase15-d08-execution-20261228.md). 로컬 214/214 신규 영향 2 test; 새로운 D08 관측/수집/실계정 성공 아님.
- HOME/원장 실제 로그아웃은 코드에 세션 local scope 미명시, 다른 기기 영향 미확정이므로 실제 조작하지 않음. 기존 승인 범위 내 실제 브라우저 재연결 후 미확인 항목 진행, 타계정·다른 기기 및 권리 보류. 기존 47/47 값/메모·17 직접 정기 원천 보류, 기존 자료·예약·자격증명·권한·비용·공유 불변, TEST/main/2.5/실발송 없음.


## 배치 103 · Hansuk D08 해석·갱신 기준 유지 결정 (2026-12-28 12:56 KST)

- 최신 B102 `adc4cf4e1d27b215a6458f7afce7dac8aef05bfe`에서 Hansuk 명시 결정 기록: 59×6=354 및 해석·브리핑/갱신 상태 기준 유지, 형님 트래커에 없어도 '해당 없음' 분리·분모 축소 금지, InvestLab 추가·보완 및 독립 기능 검증 방향. Chrome 재연결 후 미대조 수치 → 지표 해석 → 갱신 상태 순으로 적용. 원본 미제공은 실제 확인 사실만, 미확인 데이터/정의/권리/공표·관측일·수집 상태 추정 금지. [결정](./phase15-hansuk-decisions-20261227.md) · [D08 적용 계약](./phase15-d08-execution-20261228.md). B102 전사판·213/141·354칸 미판정, 수용 0/59, 기존 214/214 로컬 근거 불변. 신규 구현·테스트·실환경 재검증·DB 쓰기·원천 수집 없음(결정 append-only). 기존 17 직접 정기 원천 보류, 일정 및 2.5/TEST/main/실발송/권한·자격증명·비용·공유 금지 유지.


## 배치 104 · D08 Windows 재대조 및 지표별 해석·갱신 확인 보완 (2026-12-28 KST)

- Hansuk 13:07 KST 재연결 확인 및 B103 기준 적용. 기존 회사 Windows Chrome의 비배포 loopback/형님 공유 트래커에서 실제 읽기 전용 확인. 본인 지표 42/42 연결 및 선택 Board 보관 요약 2/2 복원; 기존 보관/원천 신규 수집·DB/관심목록 쓰기 0, 비교 종료 후 양 개인 연결 해제. 실제 실행 코드 해시 전부의 독립 재검증 아님. 개인값, 원문, 사용자 식별자, 비공개 공유 URL 미기록.
- B99~B101 미대조 숫자 후보 33개 이번 확인: 화면 표시 일치 9, 단위 환산/표시 반올림 범위 양립 10, 차이 5, 직접 비교불가 7, 복수 전망 필드 부분 대조 2. 추가 기존 후보 5개 현재 표시 재확인(일치 2/반올림 양립 1/차이 2). 이전에만 확인된 9개 표시 일치와 구별하면 전체 47개 숫자 후보의 부분 근거 존재: B104 표시 일치 11, 이전 표시 일치 9, 반올림 양립 11, 차이 7, 비교불가 7, 전망 부분 대조 2. 38개 현재 날짜 라벨 22 일치/15 차이/1 비교불가, 기존 9개 라벨 일치 포함 31/15/1; 월·월일 라벨 일치는 연도/시각/정의 일치 아님. 원천·판본·정의·측정 규격 동일성 및 실수용으로 확대 금지. [B104 별도 불변 메타데이터](./phase15-d08-comparison-20261228-b104.json).
- 차이에는 H.4.1 지준·TGA, BTC·Alternative.me 관측일/기준, S&P500 선행 PE, 기존 환율·CDX HY. REPO 낙찰 대 잔액, Z.1 분기 대 월/일 추정, 국내 생산자 물가지수 대 USD 현물 규격, 독립 계산 PE, 개별 보고 사실은 동일 정의로 승격 금지. CY2027 S&P500 매출 성장/이익률 표시 일치·이익 성장 미대조, 나스닥100 이익 성장 표시 차이·나머지 미대조; 실제 발표판·원천 정의 미확인. B101 계약 원표 11셀 미연결, 장기 그래프 15개 미표시, ETF 구성 및 원본 범위 미완전 근거 유지.
- 47개 실제 상세 DOM 중 38개 일반 해석 문구, 나머지 9개 개별 문구 관찰; Board 실제 선택 2/2, 원본 전체 대조 미확정. 전체 갱신 대장 60행(47+12+금), 47건 일일점검 표시, 48건 기준일 라벨·12건 미확인, 36건 수집 관련 문구·37건 이전 성공 관련 문구·20건 이벤트 문구 관찰(문구 존재이지 저장/실행 성공 카운트 아님). 부가 화면 자체에 일일 점검 증거 미제공, 별도 독립 원본 갱신대장 동등성 미판정. 정확 항목별 비교 코드만 보존.
- B103 결정의 표시 보완: 47 및 보조 금에 독자적 지표 정의· 해석 한계, 기존 periodView의 실제 비교 가능한 방향/수급만 설명(공백·전망·정의 차이·부분 복원 보존), 12 화면 독립 설명. 기존 ledger에서 각 카드 갱신 확인 연결, 일일 점검/관측·공표 기준일/이전 성공/보관 수집시각 분리 및 미확인 명시. 본인 관심목록의 실제 기존 원장 저장시각은 관측·수집시각과 별개, 연결 해제 즉시 제거; 신규 읽기 경로/저장 없음. 상태 집계 자체·부가 화면은 별도 점검 근거 미확인 표시. 기존 권리·대안 정의·서버 상태 및 전체 대장/필터 유지. B101 이전 불변판 유지, B104 별도 fingerprint 및 review-plan 연결, 354칸 acceptance 미변경.
- 로컬 최종 회귀 결과는 아래와 같음. 회사 Windows 새 수정판 실제 재검증 전이며 실계정·실환경 완전 수용 0/59. 다른 계정/기기, 실제 로그아웃 재로그인, 원본 전망·계약·히트맵·재고/용어 원표와 정의 미완 및 모든 독립적인 시간/수집 증거 확인은 보류. 직접 정기 17 보류·기존 07:30 예약과 이미 저장된 자료 불변, 2.5/TEST 배포/main/실발송/비용·권한·자격증명·공유 변경 없음.
- 최종 로컬 검증: phase15 회귀 218/218 (신규 4개, 실제 화면 합성 integration 포함), review-plan 59개/354기준·17 직접 정기 보류·B104 부분 근거 정확 목록 및 수용 0 확인. 실제 브라우저 수정 전 판본과 로컬 수정판 검증은 별개.


## 배치 105 · B104 수정판 회사 Windows 실환경 검증 (2026-12-28 KST)

- Hansuk 서버 실행 완료 보고 후 정확 B104 `a6791d097b3fa7a6b5c0383fbee024f1c394a5fc` 지정 비배포 loopback/no-cache Chrome 새로고침. 변경 화면 문구 실제 관찰 및 정확 B104 SHA 소스 문구 대조(전체 브라우저 실행 파일 hash·다른 기기 독립 검증 아님). [B105 실제 화면 메타데이터](./phase15-d08-runtime-20261228-b105.json), B102/B104 불변 대장 유지. 본인 42/42 보관 지표, 공식 Board 선택 요약 2/2, 기존 본인 관심종목 4개 읽기 전용 실제 연결. 보관판/원천 재수집·신규 DB/관심목록 쓰기 0.
- 47 지표 및 보조 금 1개 해석·브리핑 영역/개별 문구/관측 설명 48/48, 정확 개발 SHA 문구 대조 48/48(실제 보관 자료 열었을 때 내용 존재 및 대표 5개 상세 클릭/표시 실제 확인; 해제 후 개별 정의 문구 정확 대조). 12 화면 설명 12/12(11개 JS 정의와 갱신 대장 자체 1개 HTML 문구). 1개월→3년→1개월 실제 전환 시 48 해석·60 갱신 유지, 3년 그래프 33개 보조 금 포함(트래커 32/47, 이전과 동일); 모든 원본 해석/원천·규격 및 실제 원인·판본 동등성 판단 아님.
- 기본 최신 점검 대장과 카드 60/60(47+12+금) 읽기 상태·기준일·공표일 및 이전 성공·수집시각 표시 정확 일치, 47/47 실제 일일점검 연결, 나머지 13개 별도 점검 근거 문구; 60개 표시에서 알려진 private key/UUID 형태 미노출(전체 보안 감사 아님). 과거 12/27 보존 점검 판 선택 시 대장은 과거·카드는 최신 유지 및 현재 읽기 안내; 최신으로 복귀. 추가 수집 보류 필터 17/60. 관심종목 본인 원장 저장시각이 가격 관측/수집시각과 분리되어 표시됨. 실제 본인 목록/브리핑/보관 지표 해제: 목록 0·저장시각 카드/대장 제거, 브리핑 복원 표시 제거·기준일 미확인, 대표 4 개인 값 자리 비움 및 60 상태/기존 공용 7 카드 유지. 실제 로그아웃/타계정·기기 검증 아님.
- B104 화면 보완 실제 Windows 검증 성공(독립 원본/데이터 동등성·수용 아님). 59×6=354 기준 그대로, B104의 표시 차이 7/직접 비교불가 7/전망 부분비교 2, 날짜 차이 15/비교불가 1, 1·3년 차트 15 미연결, 계약가격 11셀 미연결, ETF 실제 구성/권리, 재고·용어 원본/판본, 전체 브리핑 범위 및 실제 타기기·타계정/로그아웃 경계 그대로. 정식 수용 0/59, 직접 정기 보류 17. 신규 코드/합성 회귀 재시험 없음(B104 기존 218/218). 기존 07:30 예약, 2.5/TEST/main/실발송/결제·권한·자격증명·공유 확대 금지 유지. 실환경에서 새 차단 없음; 수용은 미판정.


## 배치 106 · B105 실증 검토표 연결 및 잔여 실행 큐 (2026-12-28 KST)

- Hansuk 연속 진행 지시 후 최신 B105 `c15d7a2b0062dc3ece02a2963eba627ab97c3bb3` 확인. 회사 originating Chrome 연결 시도에서 현재 연결 컨텍스트 없음 확인; 새로운 실제 원본/기기·계정·수치 대조 0. 기존 B102/B104/B105 불변 증거만 사용(원본/보관자료·원천 신규 요청/DB 쓰기 0), 실환경 자체 보완은 직전 B104 코드 및 B105 확인판 그대로. `tools/phase15-d08-evidence.mjs` B105 fingerprint/정확 ID 48+12+60 및 47 일일점검/13 별도 점검·무수용 검증, `tools/phase15-review-plan.mjs --json` 별도 B105 증거/잔여 큐 연결. 기존 354 수용 필드/공식 대장 판정 그대로, 검토 출력만 실제 부분 실증과 수용 미판정 분리.
- 누적 부분/한쪽 화면 관찰 포함 328/354칸(기준별 존재59·값/원천49·이력/참조53·해석59·갱신59·저장49), 미기록 26(값/원천10·이력6·저장10). 역사 B102 당시 213/141 유지(B105 자체 설명/갱신 115개 기준 칸의 별도 부분 근거 추가). 관측 부재·불일치·자체 화면 증거까지 포함하며 완전 대조/수용 완료 수가 아님. 보조 금 별도. B105 실제 42/42·Board 2/2·목록 4개 읽기와 기존 B99 가역 검증 분리. 공식 수용 0/59.
- `tools/phase15-d08-residual.mjs` 정확 항목 경로별 중복 가능 잔여 큐: 숫자 차이7/비교불가7/부분전망2=16, 날짜 차이15/미확인1=16, 전체 지표 47의 원천·정의 동등성 별도, 15 장기 차트 부재와 17 직접 정기 원천 보류 교집합 **15/15**; 나머지 두 보류(CDX IG/HY)는 기존 승인 파생 역사 표시(공백/roll 경계/변화 보류 유지). 새 적격 이력 없이 차트를 합성하거나 정기 권리 우회 금지. 12 화면 실대조, 값·이력·저장 근거 미기록 10/6/10, 다른 기기·타인 격리/재로그인 44 개인 계정 범위 별도. 큐는 권리·실행 승인이나 실수용 목록 아님.
- 차기 Chrome 연결 후 원본 4 ETF 탭(조작 실패 기록 보존)·계약표/밴드·재고/14용어·시장/연준 브리핑 범위 검증 우선, 원문/원표 값 수집·저장 금지. 기존 후보 ETF 이용권 조건/미확인 구성 좌표/가격 경로 유지; 수치/데이터가 없는 화면을 합성하거나 추가 원천 연결하지 않음. 권리/정의 미확정, 다른 기기 및 전역 로그아웃 위험 해소 전 보류. 현재 실제 Chrome 재연결 필요(사용자 서버 재설치 불필요, B105에는 앱 코드 변경 없음).
- 영향 17/17, 전체 로컬 phase15 220/220, CLI 59×6·17 보류·잔여 ID 검증. 실제 새로운 UI/계정 검증이나 신규 자료 저장 아님. 수정 범위 개발용 검토 도구/기록만. 기존 07:30 예약, 2.5/TEST/main/실발송/권한·자격증명·비용·공유 변경 없음.


## 배치 107 · 롤오버 실환경 재접근 및 항목별 잔여 조치 (2026-12-28 KST)

- 인수인계 제시 SHA `c15d6aed0e2e5a6d2c46c40b2e3e2abf1ca4e3ea`는 GitHub 조회 422였으나 공식 개발 branch 최초 HEAD B105 `c15d7a2b0062dc3ece02a2963eba627ab97c3bb3`의 커밋 메시지 및 실제 B105 세 문서/수치가 일치. 작업 중 공식 HEAD가 B106 `f2b6f10e16501db3f7dbabff1525e55b17bd87b8`로 1커밋 전진한 것을 실제 ref 재확인. 독립적으로 준비했던 중복 B106 구현은 반영하지 않고 최신 공식 B106을 기준으로 220/220 재현한 뒤 후속 조치만 추가.
- 회사 Chrome 연동 복구, 기존 비배포 loopback 화면 읽기 전용 확인. 본인 보관 지표 42/42 연결, 3년 차트 실제 33개(보조 금 1 제외 32/47), 미표시 15개가 B101/B105 정확 ID와 일치. 15개 각 카드의 기존 미연결/부분 자료 및 원천/정의 제한 경고 확인. 계약표 7행·밴드 SVG 1, 네 ETF 히트맵은 섹션 자체 존재하나 실제 구성 미연결/보류 문구 확인, 본인 관심목록 4개 읽기 복원. 마지막 목록 해제 0개 확인, 본인 지표 연결 해제 조작 및 1개월 복귀. 새 관측/관심목록 저장 0; 전체 실행 파일 hash 및 타계정/실로그아웃/타기기 재검증 아님. 원본 Muse 탭은 비공개 페이지에 대한 브라우저 접근 심사 거부로 신규 원본 열람·대조 0; 우회하지 않음. 원본 트래커만 read-only 접근 승인이 필요. 기존 B104 실행 서버 교체 불필요(앱 코드 변경 없음).
- B106의 공식 354칸 및 10개 실행 의존성 큐 그대로. `tools/phase15-d08-residual.mjs`에 수치 16(차이7/정의7/부분 전망2), 날짜 16, 이력 15, 부가 화면12의 총 59개 중복 가능 조치 좌표를 정확 ID 일치 검사와 함께 추가. JSON/Markdown 검토표에서 항목별 기존 비교 근거 코드와 구체적인 다음 확인을 노출. 신규 추정/값/권리/수용 증거 아님. VIX는 B92 기존 개인 단일 보고 종가 활용 경로 유지; 운영 1단계 ^VIX 정기 이력 없음, 별도 기존 FRED 보존본 권리 미확정 및 직접 history 검증 미해결. 전체 중복 다운로드나 무근거 차트 생성 금지. Hansuk의 일일 확보/기록 우선 지시에 따라 허용된 기존 원천·독립 단일 사실 경로 우선, 미확보 부분의 정확한 이유 기록; 별도 제한된 원표를 자동 수집/복제하지 않음. 이번 배치 새로운 자료/일정 변경은 없음.
- 영향 18/18·전체 로컬 phase15 221/221, CLI 59×6=354 / B105 부분 근거 328·미기록26 / 정식 수용 0/59, 등록59, 지표 연결47, 직접 정기 원표 보류17 불변. 2.5/TEST/main/실발송/권한·자격증명·비용·공유 및 기존 07:30 예약 변경 없음. 다음: 원본 읽기 권한 확보 후 우선 16 수치/정의·전망, 날짜 16 대조, 원본 ETF·계약·재고·용어 등 12 화면 및 실제 기기/계정 증거. 원본 미제공 정보도 기준 제외 또는 자동 수용 금지.


### B108 · 2026-12-28 KST — Hansuk 승인 Muse 트래커 읽기 전용 실제 대조

- 공유된 시장 지표 트래커만 열고 기존 비배포 InvestLab 실제 Windows Chrome 본인 지표 표기와 대조. 원본 편집·자료 새로고침·목록 변경·기타 프로젝트 접근 없음. 숫자/정의/전망 16개 모두 실제 표시 재대조: 같은 날짜 표시 수치 차이(지준·TGA·환율), 공급/판본·단위·기준 차이(비트코인·심리지수·P/E·CDX), 원본과 다른 대안 정의(7개), 전망 부분대조(2개; S&P500 일부 필드 양립, NDX 이익 전망 불일치 및 누락). 날짜 잔여 16개 원인 분리. 수치 일치나 새 관측을 승인하지 않음.
- ETF 네 탭 SPY/QQQ/DIA/SOXX 모두 실제 선택·내용 확인, 상품 구성 수익률일과 비중일 분리, SOXX는 상위 표시 범위와 전체 구성 분리. 계약표 6개 분기·11개 범위 표시·1 미공표, 서버→일반 DRAM 및 기업용 SSD→NAND 전체 정의 경계와 실적/전망 구분 확인; 개별 범위의 원천 판본·별도 밴드 미확보. 장기 그래프 잔여 15개에서 원본 그래프 7, 상세 펼침 동작만 7, 기록축적 안내 1 확인; 지원 기간·개별 값·원표 저장 검증 아님. 원본 재고·브리핑·용어·전체 갱신 표시와 개인별 복수 관심목록도 관찰했으나 개별 원천·전체 해석 동등성 및 지표별 수집 성공 미판정.
- 개발 검토기에 B108 실제 표시 재대조 메타데이터를 42개 고유 ID에 연결. 수치·날짜·이력·부가 화면의 중복 가능한 잔여 큐는 기존 좌표와 엄격 대조. 원본 수치·표 범위 값·원문·개인 티커·원본 비공개 URL·자격증명 저장/복제 없음. 해석 5곳 개선(동일 제공자 날짜/판본, 전망 대상 연도, SOXX 상위 범위, 계약 제품 정의·전분기 변동률, 화면 전체 갱신과 개별 수집 구분). 기존 B105 실제 화면 증거는 역사판 그대로; B108 문구 수정판 실환경 재검증 전. 전체 로컬 phase15 223/223. B105 부분 근거 328/354·미기록 26 유지(새 원본 측 근거 별도), 정식 354칸 미판정·0/59. 등록 59 및 지표 연결 47, 직접 정기 17 보류 유지. 신규 DB 쓰기/수집/실제 발송/배포/main/2.5/권한·계정·결제·기존 일정 변경 없음. 기존 본인 읽기 연결 해제. 다음: 실제 원천·동일 판본/수집 이력 확보 우선, 차트/ETF/계약 표 원자료 미연결 및 실제 수정판·다른 기기 대조. 불확실 값/해석/시각 생성 금지.


### B109 · 2026-12-28 KST — ETF 구성·가격 이중 기준일과 상위 일부 표시 보완

- B108 실제 ETF 4탭 확인 결과에 대응. 기존 승인 단일 구성판 읽기 모델에 명시적인 현재 참고 priceAsOf를 허용하고, 구성 기준일과 검증된 ETF 가격일·공통 비교일을 구분 표시한다. 승인된 날짜가 없는 경우 임의 최근일 선택 없음, knownAt 이후 날짜 거부, ETF 및 개별 종목 공통 비교일/결측·stale 검증 유지. 현재 표시의 이중 날짜를 과거 상승비율에 쓰지 않는다. 비동일 날짜 표시판은 부분 자료.
- 명시적인 상위 일부 보존판만 complete:false/displayScope:top/전체 종목수/미확인 잔여/실제 부분 비중으로 읽을 수 있게 개선. 전체와 모순되거나 잔여가 없는 부분비중은 거부, 비중을 100%로 재배분하지 않음. 상위 n/전체 m·해당 부분 등락/가격 확인 수·미배정 비중 UI 및 상태 대장 구분; 전체 종목 상승비율 합성 금지. 기존 완전 구성·과거 날짜별 엄격 비교는 유지. 3 신규 합성 시험 포함 phase15 전체 226/226, 실제 ETF 원표 연결·신규 가격 수집·실측 결과 아님.
- B90/B92 기존 1단계 재사용 검토 및 VIX 단일 보도 사실 보존은 재사용. 현 개발 브랜치의 기존 Yahoo 지수 경로는 NDX/SPX, 시장동향 경로는 TNX/금/원유 및 11 섹터 대표 ETF·표본 종목으로 확인; ^VIX 및 NQ=F 또는 ETF 전체 구성가중치가 기존 경로에 없음. 원천·기준일 없는 가격, 구성 또는 시계열 생성 없음. 59×6=354 수용칸·0/59 및 B105 역사판 근거328/354·미기록26 유지. B108+109 수정판 비배포 실환경 재확인, 실제 원표·판본·가격 연결 및 각 기기 계정 대조 잔여. 기존 일정·DB·1단계 운영·TEST/main/2.5/실제발송·권한·비용 변경 없음.


### B110 · 2026-12-28 KST — B109 실제 재검증 및 링크 주소·갱신 안내 결함 보완

- Hansuk 회사 Windows PowerShell 비배포 B109 서버 구동 완료, Chrome 실제 확인. 처음 ChatGPT 링크에서 자동으로 붙은 `?utm_source=chatgpt.com` 때문에 정확한 기존 D08 허용 URL과 불일치하여 1단계 공개 이력 6개 읽기 실패가 발생. 직접 게시 자료 페이지 접근 시도는 시간 초과였으나 원인으로 확정하지 않음. 기존 코드의 정확 문자열 조건 확인 후 동일 서버에서 쿼리 없는 정규 로컬 주소로 전환, 6/6(미 국채 10년, 원달러, WTI, SP500, NDX, 보조 금) 모두 정상·현재 표시·그래프 복원. 최종 3년 차트 공식 32/47 및 보조 금 1, 미표시 기존 15 동일. B109 원래 코드의 실제 데이터 복원 및 표시 증거이며 B110 수정판을 실제 실행한 것은 아님.
- 본인 기존 보관 자료 42/42(정규 주소에서 재복원 포함), Board 선택 요약 2/2, 본인 관심목록 4개, 상태 행 60(47개 일일 점검 날짜, 48 지표 및 12 부가 화면 포함) 확인. ETF 4 실제 섹션 원표 미연결/과거 구성 보류, 계약표 7행(헤더 포함)·밴드 SVG 존재 확인, 실제 계약 범위 값 및 ETF 구성/가격 공급원 미확보. B108 해석 보완 4/5 실제 문구 확인: 동일 공급자, 전망 연도, SOXX 일부 구성, 계약 정의. 전체 갱신 설명은 모델에 있으나 정적 HTML 패널에 별도 이전 문구 사용이 확인됨. 읽기 해제 후 본인 표시 0 및 관심목록 0, 공용 원장·서버 저장·새 데이터 수집 없음.
- 정확한 D08 기존 주소와 ChatGPT 자동 부착 단일 쿼리만 허용하도록 정규 공개 주소 및 로컬 FOMC 고정판 경로 정규화. 임의 쿼리·다른 포트/호스트·fragment·중복/추가 파라미터는 기존처럼 거부, 쿼리 및 인증 정보 전달 0. 정적 전체 갱신 안내 panel을 SECTION_GUIDANCE.update_status와 직접 연결, 초기 HTML도 일치. 회귀시험 기존 226/226(허용/거부/고정판 및 실DOM 합성 표시 조건 확장). 공식 47/47 연결 및59/59 등록, B105 역사판 328/354·26 미기록, 354 수용란 및 정식 0/59, 17 직접 정기 원천 보류 유지. 실제 B110 수정판 재검증 및 ETF/계약 원천·15 장기 이력은 잔여. B109 정규 주소에서 현재 실제 사용 가능; 이 두 문구/주소 수정만을 위한 즉시 서버 재교체 불필요. 기존 TEST/main/2.5/실제 발송/권한·계정·결제/일정 변경 없음.


### B111 · 2026-12-28 KST — 기존 공개 원천 조회 실패 원인·갱신 상태 구분

- B110 실제 링크 불일치 재현에 대응해 1.5 adapter에서 기존 읽기 결과의 안전한 고정 범주만 표시: 주소/경로 불승인, 실제 404 미게시, HTTP 응답 오류, JSON/판본 확인 실패, 요청/응답 처리 실패(네트워크·접근 원인 미확정), 기존 환율 두 경로 실패(세부 원인 미확인), 상세 원인 미확인. 임의 예외 문자열·URL·개인 정보·스택·크리덴셜을 노출하지 않는다. 읽기 실패·성공했으나 해당 관측 없음·최종 관측 지연을 분리. 실제 네트워크 원인을 추정하지 않으며 원천발표/수집시각 보강·합성 없음.
- 기존 Phase1 수집/파일/loader 및 저장 경로 변경 없음. 독립 원천 읽기 각 1회·부분 실패 격리 검증, 상태 대장 및 설명의 원천 실패 범주 반영. 추가 합성 자동검증 2건 포함 phase15 228/228, 실제 B110/111 수정판 서버 교체 전이며 B109 정규 주소에서의 B110 실제 복원 기록 보존. 59×6=354 수용칸, 정식0/59·B105 부분 근거328/354 역사판 기준 유지. ETF/계약 원자료·15 장기 이력 등 잔여 의존성 그대로. 신규 자료/DB/일정/TEST/main/2.5/실발송/권한·자격증명·결제 변경 없음.


- 2026-12-28 B112: [독립 원자료 연결/검토 기록](./phase15-b112-independent-source-recovery-20261228.md). SEC 공식 공개 공시 3종 DIA 30·QQQ 101·SOXX 30 주식(기타6 포함 전체167행) 실제 원표 사실/평가액÷NAV 비중 대조 및 날짜 명시 화면·상태 연결. 현재 일별 구성, 가격, 과거 상승비율 미확보; SPY 원표 미확보. 15 장기 차트 기존 개인 보관 1문서씩 15개 확인(8 단일행, 7 전달/보도 사실; 신규 장기 이력 0); VIX metadata only. 계약 11 실범위 미연결, 공개 발표 원천 링크/실적·전망 구분 결함 보완. 로컬 234/234, B110~112 실제 수정판 확인 전. 354칸/0/59·B105 역사판 부분근거328 및 직접 정기17 보류 유지. 신규 DB/배포/main/2.5/실발송/권한·일정 변경 없음.


- 2026-12-28 B113: [SPY SEC N-30D 공시 보유명세](./phase15-b113-spy-annual-holdings-20261228.md) 2026-09-30 504개 전행 평가액 합계 정확 일치, 공시 NAV 대비 직접 계산(공시 비중과 구분) 연결. SEC 공시 당시 구성 **4/4 ETF·665개 주식 포지션+기타6**, 최신 일별 구성/가격·상승비율 미확보. 237/237 로컬, B110~113 실제 수정판 미검증, 장기 그래프32/47 실환경 역사판·15 미연결/계약11 미연결/354칸 및 정식0/59/17 직접 정기 보류/금지 경계 유지. 신규 DB·일정 변경 없음.


- 2026-12-28 B114: [SOXX 후속 SEC 공시 및 가격 재사용](./phase15-b114-sec-price-reuse-20261228.md) 2026-09-30 실제 NPORT-P 34행(주식31) 접수 index/헤더/비중 대조 및 이전판 보존. ETF 4/4 기본 합계 주식 포지션666+기타6. 정확 SEC CUSIP-티커 10개 → 기존 Yahoo 1단계 가격 경로만 연결(DIA8·QQQ8·SOXX2, SPY ID 미기재 0), 비교일/stale/부분 범위 명시. 실제 최신 가격 표시는 B114 Windows 미검증, 새 fetch/DB 쓰기 없음. 장기 그래프32/47 역사판·15/계약11 미연결, 59×6, 정식0/59, B105 부분근거328, 정기17 보류 유지. 로컬 240/240, B110~114 실제 수정판 확인 전. 금지 경계/일정 유지.

- 2026-12-28 B115: [ETF 공시 종목 식별 확장](./phase15-b115-etf-security-crosswalk-20261228.md). 실제 SEC 증권등록 24개 SPY 공시 명세(기존 행·주식 종류·수량·평가액·판본) 및 NPORT CUSIP 6개 추가, 기존 Yahoo 1단계 가격 재사용 후보 SPY24·DIA11·QQQ11·SOXX2(48 포지션, 실가격 확인 수 아님). XOM 법인 변경 경계 이전 기준가격 비교 제한. 로컬 242/242, B110~115 실제 수정판 확인 전. 정식0/59·354칸·B105 부분근거328 유지, 장기32/47 역사판·15/계약11 미연결·직접 정기17 보류 그대로. 신규 Yahoo 수집/DB·일정/TEST/main/2.5/실발송/결제·자격증명·권한 변경 없음.

- 2026-12-28 B116: [DIA 10월 말 공시판 및 과거판 표시](./phase15-b116-dia-annual-editions-20261228.md). SEC N-30D 2026-10-31 DIA 30개 전행 $44,852,604,134 합계 정확, NAV $44,876,983,718, 접수 index/정확 수집시각 미확인으로 null 유지. 기존 DIA 7월·SOXX 6월 공시 이전판 별도 열람(당시 비중·가격 미산출), DIA 새 판본 티커 11개 확인. 4/4 ETF 공시 범위666 주식 포지션 유지, 48 티커 포지션 매핑 유지, 실가격·일별 구성·장기 상승비율 미확정. 실제 1단계 GitHub Actions 증거 artifact 설정 확인: 시장동향 JSON 미포함, 바이너리 도구 제한. 로컬 244/244, B110~116 실환경 전. 장기32/47 역사판·15/계약11 미연결, 354칸·정식0/59·B105 부분근거328·직접 정기17 보류 유지. 금지 경계 유지.

- 2026-12-28 B117: [기존 1단계 실제 게시자료 독립 검증](./phase15-b117-existing-price-live-evidence-20261228.md). 공개 TEST 기존 JSON read-only 접속 성공: generated_on 2026-12-26, 11,486 관측/38 ticker, 24 연결 주식 각각 261행 2025-12-11~2026-12-24. 브라우저 전체 집계 및 실제 12/23~24 48행을 임시 로컬 입력으로 기존 parser+공시 모듈 재계산 통과(24/11/11/2 포지션, 48 가격 참고 위치). 별도 저장/신규 수집 없음. 장기 기간 직접 집계 1일/1주/1개월48, 6개월/1년47(XOM 법인 변경), 3년0. 1단계 파일 ^DJI/^IXIC/^SOX/^VIX/NQ=F 없음, index reader NDX/SPX만. 가격 미조정 종가/게시 생성일 명시, 재현용 오프라인 감사 스크립트 추가. 로컬 245/245, Windows B110~117 실제 UI 미검증. 354/정식0/59·부분근거328, 장기32/47 역사판·15/계약11 미연결·직접 정기17 보류. 금지 경계 유지.

- 2026-12-28 B118: [기존 1단계 공개 포트폴리오 종가 재사용](./phase15-b118-portfolio-price-reuse-20261228.md). 실제 기존 portfolio-public-history.json 10,565행·9 ticker(FX 포함), PLTR/TSLA 각각 1,255행 2021-12-27~2026-12-24. TSLA 시장동향 261행 중복 종가 모두 동일. SEC PLTR Class A 발행사·CUSIP 정확 확인, SPY25/DIA11/QQQ12/SOXX2=50 매핑. 실제 관측 표본 로컬 1일50·3년 SPY2/QQQ2(동일 2023-12-22 → 2026-12-24) 참고 가격 확인. 기존 FX reader 1회에서 공개 시세만 투영; 독립 source·split=1·공통 기준일, 동일 ticker 겹침·단절 거부. 실제 가격 원시 파일 복제/신규 수집 없음. 247/247; 354칸·정식0/59·B105 부분근거328·B109 장기32/47(15 미연결), 계약11·직접정기17 보류/금지 경계 유지. B110~118 Windows 실화면 미검증.

- 2026-12-28 B119: [관심종목 기존 공개 종가 재사용](./phase15-b119-watchlist-existing-prices-20261228.md). 공개 포트폴리오 8개 증권의 최근 거래일·분할계수 기준 실제 원자료 검토, 경계 관측 24행 임시 로컬 재계산 1일 8/8·3년 4/8(분할 3·이력 1 보류). 본인 목록에만 기존 두 원천 가격과 선택 기간 비교 가능 수 표시, 소유자 조회/저장 경계 그대로; 가짜 수집/성공시각 금지. 실제 본인 목록 복원/Windows 화면 신규 검증 아님. 248/248, B110~119 화면 대기. 354칸·정식0/59·B105 일부근거328, 장기32/47 역사판·15/계약11 미연결·직접정기17 보류, 금지 경계 그대로.

- 2026-12-28 B120: [이전 SEC 공시판 실제 종가 참조](./phase15-b120-etf-prior-filing-prices-20261228.md). 실제 기존 시장동향 파일 공시일/직전 거래일 26행 임시 로컬 재계산, DIA 7/31 이전판 11/30·SOXX 6/30 이전판 2/30(총 13개 과거 가격 위치, 최신 공시 50 위치와 별도). 동일 정확 공시일·공통 기준일·공시 및 가격 원천/게시판 확인, 사후 참조/PIT 아님, 전체 상승비율 계산 안 함. 249/249. 354칸·정식0/59·B105부분근거328·장기32/47 역사판(15 미연결), 계약11·직접정기17 보류. B110~120 실제 화면 대기 및 금지 경계 유지.

- 2026-12-28 B121: [미연결 원천 직접 이력 및 계약 원자료 대조](./phase15-b121-source-native-history-20261228.md). DJIA/COMP/SOX/VIX/HY OAS/BTC 현물 ETF 6지표의 실제 원 제공자 기간조회·표 링크 8개 확인·미비교 상세에 추가, 내부 그래프/수집 미연결로 명시. 반도체 계약 정의/3Q 실적·4Q 전망 혼합/회계분기 실제 실적 링크 3개 별도 분류, 원표 범위 숫자 미확보로 11칸 보류. 251/251, 354칸·정식0/59·B105 부분근거328·장기32/47 역사판(15 미연결)·직접17 보류. B110~121 실환경 대기 및 금지 경계 유지.

- 2026-12-28 B122: [기존 원천 분할 반영 종가 기준 검증·정정](./phase15-b122-verified-split-adjusted-close-20261228.md). 운영 workflow pinned SHA 실제 가격 생성 코드를 확인하여 Yahoo quote.close가 분할 반영·배당 제외, as_traded_close는 계수 환산값임을 확정. 기존 B119 공개 가격 24 경계 관측 원래 close로 직접 재계산 1일8/8·3년7/8(QLD/TQQQ/USD 추가, BITU 이력 부족), 실제 본인 목록 검증 아님. 동일 원천/공통 adjustedClose 대조·상호 가격 혼합/잘못된 basis 거부, ETF 기준 표현 정정, 최신50·이전13 위치 유지. 252/252. 354칸·정식0/59·B105부분근거328·장기32/47 역사판(15 미연결)·계약11·직접정기17 보류, B110~122 실제 화면 대기 및 금지 경계 유지.

- 2026-12-28 B123: [ETF 공시 주당 평가액 및 실제 종가 대조](./phase15-b123-etf-filing-valuation-check-20261228.md). SPY504·DIA30 공시 보유수량/평가액에서 534 주당 평가액 표시(시장 종가 아님). 기존 실제 게시 원본 48행 임시 parser 검증: SPY 동일 9/30 24/24 1센트 이내, DIA 공시일 10/31 종가 없음(10/30 별도 11/11 근사 일치, 동일 날짜 불인정). 참고 비교 양끝 종가·확인된 방향 수·가격 공백 표시, 전체 상승비율/PIT/수용 승격 없음. 255/255, 장기32/47 역사판·15/계약11 미연결, 직접정기17 보류, 354칸·정식0/59·부분근거328 유지. B110~123 실제 화면 및 트래커 대기; 금지 경계 유지.

- 2026-12-28 B124: [선택 SEC 공시판 기준일 실제 종가 비교](./phase15-b124-etf-selected-filing-date-prices-20261228.md). 기존 실제 9/29→9/30 48행 임시 로컬 검증으로 SPY24/504·QQQ11/101·SOXX2/31=37개 선택 공시일 1일 변화 참고 위치 추가, 현재50·이전13과 분리. DIA0(동일 공시일/접수 근거 없음), PLTR 해당 원천 미보유. 선택 기간/공통 기준일/검증된 판본·접수 확인, 양끝 실제 종가 및 확인된 방향·비중만 표시, PIT/전체 상승비율/수용 승격 없음. 회귀257/257. 354칸·정식0/59·B105부분근거328·장기32/47 역사판(15 미연결)·계약11·직접정기17 보류 유지. B110~124 Windows 실화면 및 트래커 대기, 금지 경계 유지.

- 2026-12-28 B125: [보유 VIX 원자료 실물 및 오프라인 장기 이력 검증](./phase15-b125-vix-existing-file-audit-20261228.md). 기존 사용자 CSV 두 파일 9,336/9,636행 실제 읽기 전용 확인, 9,333 공통 종가 모두 일치(1990-01-02~2026-12-08), FRED 공백302·한쪽 날짜 4·Cboe 형식 OHLC 범위 예외47 분리. 실제 기존 VIX 기간 엔진 6/6(pt), 3년 774점 확인; 개인 오프라인 검증기 및 원천 상세 집계만 반영. 원자료 재다운로드/저장소·DB 복제/웹 가격 연결/수집 성공 시각 없음. 260/260; 354칸·정식0/59·B105부분근거328, B109 실제 장기32/47(온라인15 미연결), 계약11·직접정기17 보류, B110~125 실환경 검증 Hansuk 시점 보류, 모든 금지 경계 유지.

- 2026-12-28 B126: [DIA 공시 공정가치 평가기준 및 별도 날짜 종가](./phase15-b126-dia-fair-value-context-20261228.md). SEC Note 3 실제 확인, 휴장 보고일에도 공정가치 평가·다른 평가 허용; 접수시각 미확보. B123 기존 실제 10/30 가격 11개 및 공시 10/31 주당 평가액 11/11 1센트 이내 재계산, 별도 날짜 표시 및 집계 추가(동일일0·공시일 등락0). 최신50/이전13/선택 공시일37 위치 그대로; 262/262. 354칸·정식0/59·부분근거328·장기32/47 역사판(온라인15 미연결)·B125 VIX 오프라인6/6 별도·계약11·직접정기17 보류, B110~126 실화면/트래커 Hansuk 시점, 금지 경계 유지.

- 2026-12-28 B127: [계약가격 11개 미연결 칸의 개별 원천](./phase15-b127-contract-cell-source-evidence-20261228.md). 실제 공개 자료 분기·품목별 조회로 11/11 관련 링크 및 상태 표시: 양쪽 전망범위6, Q2 서버 DRAM 분기 종료 평균가격 소개1(원표 동일성 미확정), 단측 전망1, 방향2, 후속 분기 방향1. Q3 서버 DRAM 정확 품목 전망 출처 신규 확인. 원자료 연결 실제 0/11, 구조상 미공표1 유지, 원시 수치/연결 밴드/수집 성공 미생성. 263/263, 354칸·정식0/59·부분근거328·장기32/47 역사판(온라인15 미연결)·B125 오프라인 VIX6/6 별도·직접정기17 보류, B110~127 실제 화면/트래커 Hansuk 검증 시점, 금지 경계 유지.

- 2026-12-28 B128: [ETF 공시 기준일 PLTR 기존 공개 종가 재사용](./phase15-b128-etf-filing-portfolio-price-20261228.md). 실제 기존 PLTR 1,255행(2021-12-27~2026-12-24), 분할계수1 전량 확인. B124 실제 24개 티커와 PLTR 두 날짜 표본 계산으로 9/29→9/30 SPY25/504·QQQ12/101·SOXX2/31, 선택 공시별 37→39 위치, SPY 동일 날짜 주당 평가액 대조 24→25/504(확인된 25/25 1센트 이내). 보조 게시 생성일 미확인, 정확 주원천 기준일 고정·판본·날짜·분할·중복 가드, UI 행별 원천 및 CLI 보완. 265/265. 현행/이전 공시 및 실제 화면 재실증 아님. 354칸·정식0/59·부분근거328·장기32/47 역사판(온라인15 미연결)·B125 오프라인 VIX6/6 별도·계약11 원자료 미확보·직접정기17 보류, B110~128 실화면/트래커 Hansuk 시점, 금지 경계 유지.

- 2026-12-28 B129: [NPORT 실제 보유수량·동일일 종가 교차검증](./phase15-b129-nport-shares-valuation-20261228.md). SEC 네 공시판 C.1/C.2에서 exact CUSIP/USD 평가액/실제 주수 확인: DIA 7/31 11, QQQ 9/30 12, SOXX 6/30·9/30 각각2 =27개 위치. 기존 실제 6/30·7/31 종가 13 및 B128 9/30 표본 재사용, 27/27 동일일 주당 평가액 대 실제 종가 1센트 이내(공시별 중복, 전체 구성 아님); SPY 25 포함 총52 동일일 공시 위치, DIA 10/30 별도11 제외. 행 단위 exact 판본 가드/미검증 수량 null/UI·감사 CLI 보완. 등락 수·수용과 별도, 267/267. 354칸·정식0/59·부분근거328·온라인 장기32/47 역사판(15 미연결)·계약11 원자료 미확보·직접정기17 보류·VIX 오프라인6/6 별도, B110~129 실환경은 Hansuk 시점, 금지 경계 유지.

- 2026-12-28 B130: [QQQ 6월 공시 원표·기존 종가](./phase15-b130-qqq-june-nport-20261228.md). SEC 실제 6/30 NPORT 105행(주식102·현금성2·파생1)·실제 주수12 추가; 9월판101 유지/6월판 별도 표시. 기존 게시자료 11+PLTR1 실제 6/29→6/30 비교 12/102(상승9·하락3·미확인90), 공시 주당 평가액과 동일일 종가 12/12 1센트 이내. 이전 공시일 위치 13→25, 선택39 유지, 동일일 주당 평가액 대조 52→64(NPORT39+SPY25, 공시별 중복), 최신50 기존 증거 유지. 이전 판본 감사 CLI, 270/270. 354칸·정식0/59·부분근거328·온라인 장기32/47 역사판(15 미연결)·계약11 원표 미확보·직접정기17 보류·VIX 오프라인6/6 별도, B110~130 실제 화면/트래커는 Hansuk 시점, 금지 경계 유지.

- 2026-12-28 B131: [ETF 두 공시판 실제 구성·비중 대조](./phase15-b131-etf-composition-compare-20261228.md). QQQ 6→9월 100개(동일 ID99+SEC Ferrovial ISIN/CUSIP 교차1), 이전만2·후속만1; SOXX 28개, 이전만2·후속만3; DIA 7→10월 기존 정확 주식 종류/ID 11개 부분 대조, 각19 미확인 및 후속 접수시각 미확인. SPY 단일판. 합계139 공시별 일치 위치, 비중 차이 %p만, 편입·이탈/수익률/매매/PIT/전체 상승비율 아님. 비교 UI·감사 및 276/276. B130 가격 대조 지표 유지, 354칸·정식0/59·부분근거328·온라인 장기32/47 역사판(15 미연결)·계약11 원표 미확보·직접정기17 보류·VIX 오프라인6/6 별도, B110~131 실제 화면/트래커 Hansuk 시점, 금지 경계 유지.


- 2026-12-28 B132: [기간 단축 적용 및 우선 수용 준비](./phase15-b132-priority-batch-20261228.md). Hansuk 지시: ETF 구성/가격 추가 세부 확장 후순위(ETF 4개 수용 유지), 장기15·계약11·실환경 및 59개 수용 우선. 기존 B108/B109/B112/B121/B125/B127 및 B105 근거 재사용, 15개 출처/기준일/추정·대체 분류, 11개 후보 범위와 미공표1 분리, Muse 읽기 전용 8개 묶음 분담 후보·실환경 검증 순서. 검토표 `--priority`/`--priority-json`, 수치·날짜 16+16→22 고유 ID, 354칸 중 현재 근거 사전 수용 불가41(값/출처24+이력17), 잔여313도 미판정(정식 합격/불합격 아님). 281/281 회귀, 47/47·59/59·정식0/59·부분근거328·온라인 장기32/47 역사판·계약0/11·VIX 오프라인6/6·직접정기17 보류 불변. 신규 수집/원자료 연결/실환경/수용 없음; B110~132 실제 검증 Hansuk 시점, 금지 경계 유지.


- 2026-12-28 B133: [원자료 미확보 지표·계약표의 표시와 갱신 근거 정정](./phase15-b133-limited-source-status-20261228.md). 장기15 단일 보도/추정/전달/전망·CDX 2개 대안을 실제 검증된 투영에서 명확히 구분, 기존 보관 성공과 정기 수집 성공 분리(정기 미확인), 카드·핵심 요약·갱신 리스트 및 조회시각/부분복원 가드. 계약표·밴드·갱신 상태 동일 선택판 원표 범위 수/보고 관측/전망/미확보·미공표: 실제 0/11·미확보11·미공표1, 후보 원천 링크를 수치로 계산하지 않음. B132 우선 검토표 유지, 기존 7+2개 시험 보강 및 신규 2종 묶음 회귀 283/283. 47/47·59/59·354칸·정식0/59·B132 사전 수용 불가41·B105부분328·B109 온라인 장기32/47 역사판·VIX 오프라인6/6·계약0/11·직접정기17 보류 불변. 신규 원자료/실환경/DB/배포 등 없음, B110~133 Hansuk 검증 시점.


## 2026-12-29 KST · 일일 정기점검 실제 실행 (B66/B68/B81/B85/B87/B96 최신 계약)

- 시작 HEAD [51d2b2e](https://github.com/whsmac/investlab-test-pages/commit/51d2b2e8ba34c098406e7bdd920c9deb9eb0fb67), SHA 고정 계약·manifest·scripts와 local imports 임시 비공개 준비. 07:30 KST 시간 게이트 후 원천 요청, B85 시작 checkpoint 24지표/13그룹/28 lane. 기존 12/27~28 일일판 불변. 최초 가용시각 미확인 null, private-descriptive-only, PIT/model false. 실제 후보 metadata:

```json
[
  {
    "group": "h41",
    "cycle": "2026-12-28",
    "observation": "2026-12-23",
    "basis": "publication",
    "confirmed": true,
    "confirmedAt": "2026-12-28T22:31:30.640Z",
    "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261228/"
  },
  {
    "group": "treasury",
    "cycle": "2026-12-28",
    "observation": "2026-12-28",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-28T22:31:30.640Z",
    "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612"
  },
  {
    "group": "nyfed-sofr",
    "cycle": "2026-12-24",
    "observation": "2026-12-24",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-28T22:31:30.640Z",
    "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-24&endDate=2026-12-24&type=rate"
  },
  {
    "group": "nyfed-overnight-ops",
    "cycle": "2026-12-28",
    "observation": "2026-12-28",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-28T22:31:30.640Z",
    "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-28&endDate=2026-12-28&operationTypes=Repo%2CReverse%20Repo&term=overnight"
  },
  {
    "group": "coinmetrics-btc",
    "cycle": "2026-12-27",
    "observation": "2026-12-27",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-28T22:31:30.640Z",
    "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-27&end_time=2026-12-27&page_size=2000"
  },
  {
    "group": "crypto-fng",
    "cycle": "2026-12-28",
    "observation": "2026-12-28",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-28T22:31:30.640Z",
    "sourceUrl": "https://api.alternative.me/fng/?limit=1"
  }
]
```

- 공식 보관 실제 신규 10지표/10판/10행: H.4.1 12/28 발표(12/23 수요일 Table 1/5 USD million 동일 3개 교차 및 총자산) 4종; Treasury 12/28 명목 2 Yr 1; NY Fed SOFR 12/24(12/28 공표 영업일, 명시 revision field 확인) 1; NY Fed 12/28 overnight Results 동일 원본 2(ON RRP/SRF 대안, 운용 ID); Coin Metrics UTC 완료 12/27 1; Alternative.me UTC 12/28 1. 실제 공식 원본/정규화 선택 근거 확인, B85 plan, 정확 history row 전체 보호·singleton owner·window·keys/rows fingerprint 및 SERIALIZABLE/CAS insert 각각 1, 분리 exact_matches 각각 1(10/10). 기존 이력/DB 행·권한 변경 및 중복 insert 0. receipt/event append 및 B85 이후 checkpoint: H.4.1 12/28, Treasury 12/28, SOFR 12/24, repo 12/28, BTC 12/27, FNG 12/28. BLS legacy publication null 유지.
- **신규 차단 NDX 독립 선행 P/E**: 12/28 관측이 API에 있으나 응답 `_license` 및 [공식 현행 약관](https://dollarliquidity.com/en/license)에서 forward P/E(해당 API 포함)를 CC BY 4.0 예외로 분리하고 application/dataset 사용권 별도 요구. 기존 12/27 CC BY 4.0 보관판 불변; 새 값/DB/receipt 미생성, rights/definition gate로 failed 기록. 명시 이전 권리 부여는 유지 문언 확인; 신규 권리 확정 전 재수집/대체 금지.
- FOMC 효력일 최신 12/10 동일. BLS CPI 12/10, PPI 12/15 11월 실제 발표 및 일정 확인, 12/21 정정은 September supplemental XLSX(기존 12/27 보관 이전)로 API 신규 판 확정 근거 아님; 기존 6 legacy publication null, POST 0. BEA 12/23 11월 발표 유지/차기 1/28, XLSX 요청 0. Z.1 12/10 2026Q3 유지/차기 3/11, ZIP 0. BOK 12/22 11월 잠정 발표와 공식 달력 확인, 새 PPI 발표 없음, ECOS CSV 0. 기존 1단계 공용 파일 네 개의 날짜 메타데이터만 사용: SPX/NDX/US10Y/WTI 및 FX 보조 최신 12/24, FX primary 12/18, 금 보조 12/24. M2 기존 task 마지막 완료 12/24 KST 이후 신규 완료 없음, 12/22 exact receipt 유지, 신규 metadata 0; 준비 중 H.6 current 공개 페이지 요청 1회가 포함됐으나 해당 응답 즉시 삭제하고 시리즈 해석/원자료 재저장/별도 M2 수집에 사용하지 않음. CFTC 별도 일정 불변.
- 웹 17: AP 12/28 마감 보도는 B190 기존 별도 근거 및 CBC 기존 공급자 차이(당일 CBC 장중만 검토), 신규 curated 미작성. SOX 독립 동일 제공자 정확 마감 수치 미확보(원표/가격 불일치 저장 금지), HBM MemoryIndex 12/28 표시는 back-cast/다른 인용 원천, GPU 12/28 게시도 실제 12/25 세 매물 평균 기존 관측, Grant Bishop 12/23 종가 기존 추정 유지. irates credit latest 12/24 및 About attribution 확인, 12/28 신규 finalized print 미확인; 과거 JSON 요청 0. Farside 12/28 표 전체 미공표 placeholder, 0 추정/저장 금지. CTA 주간 헤지펀드 흐름은 일간 CTA 아님; 성장/마진 전망/TTM은 요청 구조와 불일치; CNN 동일 공급자 마감 새 판 미확보. CME/ICE/FRED/Cboe 및 SOX PE 권리 보류 유지, VIX/VXN 직접/간접 원표 저장 0. 신규 개별 보도판 0. 별도 D07 RSS Board 정책/연설 각 실제 HTTP 응답 15개 parser 정상, 12/09 및 12/18 이후 신규 eligible 없음, 새 원문/개인요약/receipt 없음.
- 후속 화면 연계: 새 10 receipt key 유일, exact itemId/variant/series/releaseId/sourceUrl/기준시각 검증, 같은 판 success event와 recurringStatusView 수집 성공/lastSuccessAt 일치 10/10, private key/rows/owner 비노출. 요청 영향 시험: 4 파일 57/57, application integration 초기 임시 checkout에 정적 HTML 누락(파일 없어서 본 시험 미실행); 동일 SHA의 market-trends.html 및 FOMC fixture blob 대조 후 해당 파일 시험만 재실행 1/1, 총 실질 58/58. 실제 사용자 환경/계정 검증 및 수용 아님. B85 checkpoint/일일 정상화 역사 검증 성공.
- 실제 V2 일일대장 completedAt `2026-12-28T22:36:22.352Z`: 47/47 상태 기록(신규 exact 10, 기존 재사용 5, 새 관측 없음 5, 미공표/휴장 14, 권리 4, 정의·공급자 6, 적합 보도 없음 2, 권리 변경 실패 1, 미점검/offline 0). 수치 원본/SQL/개인 ID 및 private payload GitHub 미보존. 기존 직접 원천/권리 보류, 2.5/TEST/main/실계정/실기기/실발송/관리·비용·공유 변경 없음. 본 실행 기록은 수용이나 별도 task history 감사 결과 아님.

## B192 실환경 1차 대조 · 보완 (2026-12-29 KST)
- 기준: Hansuk 회사 PC 사용자 명시 SHA 732e22e00f775db309008a3e9c156ab995051019, 비배포 로그인 Chrome, 트래커 읽기 전용 실제 비교. [실환경 대조 보고](phase15-b192-real-environment-20261229.md), [354칸 실제 판정](phase15-b192-live-acceptance-20261229.json).
- 47/47 지표 상세 해석/갱신 표시, 본인 42/42·연준 2/2·관심 4 복원, 그래프 32/47(장기 15 미연결), 반도체 공개 보고 참고 표시 11/11 대응(원표 0/11). 354칸 통과 75·불일치 26·추가 확인 253·수용 0/59. 원천 및 실제 검증 없이 수용 승격 금지.
- H.4.1 공식 Table 1 동일 발표 내 주간 일평균/수요일 잔액 기준 차이 분리; 기존 시장 요약 날짜 명시, 용어설명 14개 독립 보완. 일일수집 갱신에 따른 합성 테스트 기준일 고정 및 실제 체크포인트 검사. 로컬 500/500, 수정판 실제 기기 확인 잔여.
- 다음 개인 장기 자료 고정 31개(개인 ZIP, 저장소 외) 실제 일괄 열기. 기존 실행판 유지 후 필요한 수정 모아 재실행. TEST/main·DB 변경·실제 발송·2.5 금지 유지.

## B193 B192 통합 보완 및 실제 개인자료 검증 (2026-12-29)
- [실기기 31파일 결과 및 미선택 이유](phase15-b193-local-restoration-20261229.md) · 실제 29개/29경로, 미인식/중복 0; CNN 이전 2판본 미개방 정상, 임시 7+VIX 2 미선택. 실제 COMP/SOX GIW 759일 각각 6기간, 본 그래프 32/47 유지. 기존 354칸에 34좌표의 관찰 증거 추가, 75/26/253, 수용 0/59.
- 기존 사용자 Library VIX 두 파일 재확보(공통 9,333일·종료 12/08, 6/6 로컬), 33개 통합 개인 ZIP 로컬 reader 31파일/30경로·16/17 참고 항목. B192+193 한 번에 재실행 후 33파일 실제 선택, 미선택 이유 화면 개선, 개인 이력 상태 구분. 로컬 501/501, 실기기 수정 화면 미확인. Hansuk 요청: 업무 탭 포커스 전환 최소화, 백그라운드 보장 불가 시 강제 전환 금지, 실제 확인 필요 단계만 요청. TEST/main·DB·실송신 없음.

## B194 개인 원천 재입수 및 장기 이력 독립 마감 (2026-12-29)
- [실제 재입수 및 독립 대조](phase15-b194-source-recovery-20261229.md): 7개 중 6개 실제 원파일(구 SHA 4, DJIA/HY 새 확인 2), S&P XLS HTTP403·FRED DJIA 대안. COMP/SOX FRED-GIW 각각 759일 소수 둘째 자리 일치, DJIA 12/28 AP 종가와 일치; HY 5/6기간, FSR 442월, NQ 2010일. 기존 원천과 새 판본 별도, 원값 생성/재배포 없음.
- 기존 33개+6개 로컬 39파일 선택, 37파일/35경로·17/17 참고 영향. 15개 장기 독립 상태와 45개 검증 좌표 연결, 본 그래프 32/47·원표 0/11·실제 354칸 75/26/253·정식 수용 0/59 유지. 로컬 503/503. 선택적 PowerShell 직접 입수 보조 도구 작성(Windows 실행 미검증), B194 한 번만 서버 교체 권장, 현재 개입 없음. Chrome/트래커/TEST/main/2.5/DB·권한·실발송 조작 없음.

## B195 Nasdaq GIW 12/28 공식 EOD 신규 원판 (2026-12-29)
- [실제 원천 입수·복원·독립 종료](phase15-b195-giw-official-eod-20261229.md): 공식 COMP/SOX 양쪽 기존 759일 원시 종가 일치, 12/28 신규 1행씩, 760일·3년 752점. COMP AP 보도와 소수 둘째 자리 일치; SOX 별도 제3자 대조 및 트래커 미검증. 고정판 B195 별도 SHA/원천/판본 비교키, 기존 B171 및 원천 미확인 후보 유지.
- B195 42파일/38경로, 41 실제 선택(33+8)·39파일/37경로·17/17 참고 영향. 임시 9 중 기존 7개에서 6 재입수, 추가 GIW 2개, XLS 403 단독 잔여. B195 사용자 선택 직접 입수 PowerShell 도구(Windows 실행 미검증). 로컬 505/505. 354칸 75/26/253·수용 0/59·본 장기 32/47·원표 0/11 유지. Chrome/TEST/main/2.5/DB/실발송 변경 없음.

## 2026-12-30 KST · 1.5 정기 점검 실행 (B222/B221/B220 우선)

- 실행 소스 HEAD `068ff8ee629831bd1ec8d94bda673b5c7c39adc6` (준비판 92604b69 이후 변경 1커밋 비교 후 변경 의존 모듈을 동일 SHA로 교체). 07:30 KST 게이트 후 실제 원천 요청·보호 저장 실행. PHASE15_INTAKE_MODE=tracker; B216 단일 checkpoint ownerCount=1, candidateCount=keyCount=28, 유일성 검사 통과. B85 시작 24지표/28단위 메타데이터 checkpoint 및 실제 원천 4그룹 --plan 통과. 신규 후보/저장/화면연계/정식 수용을 구분.
- 공식 신규 5개 지표/5판/5행 실제 SERIALIZABLE CAS insert 1 및 각각 독립 exact_matches=1: Treasury US2Y 12/29, NY Fed SOFR 12/28, ON RRP 및 SRF 12/29(동일 원문 1회), Coin Metrics BTC 12/28 UTC 완료 관측. 실제 응답 bytes 해시·수집시각, 미확인 최초 공표일 null. H.4.1 네 항목 12/28 공표 기존판(12/23 관측), 다음 12/31 ET 일정 전. BLS CPI 1/13, PPI 1/14, BEA 1/28, Z.1 3/11, BOK 12/22 11월판 유지(달력 확인); 새 원자료 다운로드/쓰기 없음. M2 별도 경로의 동일 기존 12/22 영수증 및 phase2 HEAD 확인, 새 수집/재저장 없음. CFTC 기존 경로 변경 없음.
- 실제 확인 B85 후보 메타데이터(값 없음):
```json
[
  {
    "group": "treasury",
    "cycle": "2026-12-29",
    "observation": "2026-12-29",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-29T22:30:28.425Z",
    "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612"
  },
  {
    "group": "coinmetrics-btc",
    "cycle": "2026-12-28",
    "observation": "2026-12-28",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-29T22:30:28.584Z",
    "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-28&end_time=2026-12-28&page_size=2000"
  },
  {
    "group": "nyfed-sofr",
    "cycle": "2026-12-28",
    "observation": "2026-12-28",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-29T22:30:30.203Z",
    "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-28&endDate=2026-12-28&type=rate"
  },
  {
    "group": "nyfed-overnight-ops",
    "cycle": "2026-12-29",
    "observation": "2026-12-29",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-29T22:30:30.268Z",
    "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-29&endDate=2026-12-29&operationTypes=Repo%2CReverse%20Repo&term=overnight"
  }
]
```
- B218 CDX IG/HY 12/28 실제 공개 거래 집계 각 1건(IG 보고/HY 등가 스프레드 추정); 동일 credit 웹/JSON 응답 재사용, 각 최신 실제 history/CAS 및 독립 exact_matches=1. followup과 receipt 동시 append, 만기·거래 표본 정보 유지. 12/29 거래 관측 확정 아님. 다른 원천으로 메우지 않음.
- 선택 계정 경로: B221 daily-pending 실제 append와 별도 verify owners=1, added=expected=verified=10, payload 전체 일치. phase15-account-proof exit 0, 실행창 내 새 ACCOUNT_DAY_RECEIPTS 6: GIW COMP/SOX 12/29 각 1, NQ 2차 연속물 12/29 1, FearGreedFlow 2차 12/29 1, Trader 12/23·24 각 1. 대표 4지표 대장 연결, Trader 12/28·29 peer-gap-retry(2일) 별도 보완 대상; GIW로 Trader 값을 대입하지 않음. 계정 10문서 중 별도 FRED DFEDTARL/U 같은 12/29 하한·상한 쌍 1건 독립 전체일치, 효력일 변경 및 새 공식판 아님. BTC ETF/NQ/CNN 12/28 정정 충돌 3건 별도 보존, 신규·무변경 성공 및 receipt/합계 제외. CoinBoss 12/29 미확인, pendingDates 신규확정 없음. 다른 원천/다른 날짜 대입 없음.
- FSR 보고서 11/13 기존판, GPU Poet 12월 부분월 기존 동일, HBM SEMIXClub 12/29 no-new-quote 및 VLSI 보도 10/02 기존, TrendForce 12/24·29 판 기존 재사용. FilingsReport SPX/NDX 2026Q3 기존 참고(현재 구성사, 매출·마진; 공식 CY 전망 대체 금지). 산업 재고 index retry, research index 새 링크 0. Tickmill 동일 조건 새 적격 보도 미발견, Corgi 기존 보도 외 타사 SOX NTM은 정의 보류. AP 12/29 마감 보도 확인(https://apnews.com/article/wall-street-stocks-dow-nasdaq-a258be904578b15928e8122c9aebd531), 다우 기존 수집/curated 동일 원천 경로와 분리, 신규 저장 미실시. DollarLiquidity 공개 페이지의 forward PE dataset 라이선스 조건 유지 확인, 별도 XTB 12/29 보고는 동일 정의/판본 불확실하여 원장 미추가. 유료 구매 없음; 구매로 해결될지는 미확인.
- 이번 실행의 환경 제한: 실행 도구가 Yahoo ^VIX 직접 요청과 1단계 Pages 기존 산출물 재다운로드를 차단했다. 해당 요청/파일을 우회하거나 사용하지 않았다. 1단계 기존 증빙 문서 B218/B220/B222 및 이전 대장의 검증 날짜만 재사용(12/28 SPX/NDX/TNX/WTI, 12/24 환율), 최신 12/29 phase1 파일/공통일 검증 미실시. PHASE15_BENCHMARKS 미확보; Trader/GIW는 실제 계정 checkpoint 및 당회 피어 날짜로 제한 대조. VIX 온라인 값/영수증 0, VXN 제외. 명시 제한·중복 방지상 FRED 지수/ICE HY 직접 보완 미실시; GIW/Trader 등 독립 경로만 수행. FNG B250 12/29 동일 UTC 관측 공개 참고(실제 원문 입수시각 미상) 재사용 확인; 재요청/계정 성공 없음. 새 UTC 날짜에 재확인. FINRA 직접 새 값 미입수, Z.1 경로 별도 유지. 현재 실행의 미검증 원천은 성공으로 세지 않음. 
- 연준 RSS policy 12/09, speech 12/18 기존 최신 동일(각 1회 실제 확인); 신규 원문/요약/저장 없음. 기존 자료 재확인 범위 확대 없음.
- V2 대장 `2026-12-29T22:36:05.415Z` 정확 47/47: 신규 exact 대표 11지표(공식 5·CDX 2·계정 4), 기존 근거 재사용 5, 미공표/주기전 19, 무변경 1, 정의 보류 5, 적격 보도 없음 2, 실패 1, 미점검 3. 계정 문서 10/10 + 공식 5/5 + CDX 2/2 = 실제 추가·별도 재조회 17/17; 정정 보존 3건 제외, 그 외 14건(대표 지표 수와 다름). CoinBoss 재확인·Trader 누락·NDX 이용조건·VIX 환경 제한 및 미점검 독립 원천 계속 점검. 대장에 수록되지 않은 추가 주간/분기/산업 등은 후보/보관 상태 구분. 
- 새 공식 receipt/event/statusView 동일 variant/releaseId 및 실제 collectedAt 5/5, manifest 키 51/51 유일, 원천 값/개인키 비노출. 영향 5개 node test 파일 전체 60/60 통과, V2 normalized stdout 및 기존 append-only 이력 검증 성공, B85 checkpoint 사후 계산 실행. 실제 로그인·서버·휴대폰·트래커 최종 대조/정식 수용 별도(0/59). TEST 배포/main/2.5/발송·스키마/권한/비용 변경 없음. 개인정보·원문·SQL 및 임시 자료 GitHub 미수록.


# 2026-12-31 KST · 정기 07:30 실행 실측 기록 (B222 실행 계약)
- 실행 시작 기준 개발 HEAD [e82908e](https://github.com/whsmac/investlab-test-pages/commit/e82908e14c4b2803ffb400b5909ccc8a0da125f8). 07:30 게이트 이후 자료 수집, tracker 모드, B216 실제 checkpoint 단일 행 ownerCount=1, candidateCount=keyCount=38, 키 유일. 이전 실행 및 기존 source 판본 우선. 사용자 서버·계정 로그인·실기기·정식 수용 검증 별도. 실행 환경의 기존 Yahoo ^VIX 및 phase1 Pages 산출물 재요청 차단을 우회하지 않음; 신규 VIX 관측/receipt 없음. VXN 범위 외. 최신 SPX·NDX 공통일 파일 미확보, 기존 증빙 12/28 SPX/NDX/TNX/WTI 및 12/24 FX만 재사용. FRED 직접 지수·ICE HY 경로 재요청하지 않음; M2 별도 branch 기존 [7f08694](https://github.com/whsmac/investlab-test-pages/commit/7f08694971afc20c2d5c7272f63cec567514375a) 변동 없음, CFTC 별도 경로 유지.
- B85 실제 원천 공표/관측 후보 5그룹, 사전·후속 checkpoint 및 실제 후보 --plan 실행 성공(메타데이터 전용). 아래는 실제 확인된 source 좌표/입수시각, 관측 자료가 아니라 공표 후보 메타데이터:
```json
[
  {
    "group": "treasury",
    "cycle": "2026-12-30",
    "observation": "2026-12-30",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-30T22:30:06.050Z",
    "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612"
  },
  {
    "group": "nyfed-sofr",
    "cycle": "2026-12-29",
    "observation": "2026-12-29",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-30T22:30:07.507Z",
    "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-29&endDate=2026-12-29&type=rate"
  },
  {
    "group": "nyfed-overnight-ops",
    "cycle": "2026-12-30",
    "observation": "2026-12-30",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-30T22:30:07.531Z",
    "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-30&endDate=2026-12-30&operationTypes=Repo%2CReverse%20Repo&term=overnight"
  },
  {
    "group": "coinmetrics-btc",
    "cycle": "2026-12-29",
    "observation": "2026-12-29",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-30T22:30:06.275Z",
    "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-29&end_time=2026-12-29&page_size=2000"
  },
  {
    "group": "crypto-fng",
    "cycle": "2026-12-30",
    "observation": "2026-12-30",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-30T22:30:07.193Z",
    "sourceUrl": "https://api.alternative.me/fng/?limit=2"
  }
]
```
- 공식 6개 판본 정확 신규 append 6/6 및 별도 independent exact_matches=1 각각 확인. 미 국채 2년물 12/30, SOFR 12/29, ON RRP/SRF 12/30, Coin Metrics BTC 12/29, Alternative.me FNG 12/29~30 (B250 12/29 원본은 이전 실제 입수시각 미확인 공개 참고, 당회 최소 누락 2일 공식 응답 확인 및 12/29 일치, 실제 새 원문 시각만 적용). 공식 release 5그룹 실제 보호 history 한 행 전체/serializable CAS. 원천 자료 7개 관측행, 6개 보관판. D05 미발표/공백 추정 없음.
- CDX 12/29 IG 보고·HY 등가 스프레드 추정 각각 1개, 동일 JSON 응답(12/30 UTC 22:30:11.334Z) 재사용, 독립 protected history/CAS 및 exact_matches=1 각 1, followup/receipt 동시 추가. 만기·거래 표본수·보고/추정 유지, 공식 지수 호가 아님, 12/30 관측 미확정.
- B221 계정 묶음 실제 append 9, 별도 verify owners=1, expected=verified=9, 전 payload 일치. phase15-account-proof exit 0, 새 ACCOUNT_DAY_RECEIPTS 5: GIW COMP·SOX 12/30, NQ 연속물 12/30, CoinBoss 현물 BTC ETF 12/29, Trader 12/28. 대표 일일 4지표. Trader 12/29~30 peer-gap-retry 2일, 다른 원천 값 이식 없음. CoinBoss 전일 미확정 12/29 후속 관측 확인; 현재 미확인 trailing zero 없음, 12/30 아직 관측 없음. NQ·CNN 12/29 정정 충돌 2건은 별도 보존, 성공·신규/무변경 receipt 제외, CNN 12/30 CSV/JSON은 일치하나 공급자 최종 마감 증명 없고 기존 시각/값 충돌 공개 근거가 있어 후보 제외. GPU Poet H100 PCIe 12월 부분월 변경판 및 DFEDTARL/U 12/30 동일일 보호 쌍 각 1건 개인 추가 및 전체 exact readback 성공; 부분월 호가 추정과 월말 확정, 정책금리 효력일 변경은 구분. GPU 별도 일일 대표 receipt 없음(정의 보류).
- FSR 11월 기존판, FactSet 새 적격 연결 없음. FilingsReport SPX·NDX 2026Q3 기존 참고, 매출·마진과 공식 이익성장·CY 전망 구분. HBM SEMIXClub 12/30 새 적격 호가 없음, VLSI 기존 10/02 보도 유지. TrendForce 12/24·29 보관 발표 재사용. DRAM spot 12/30 새 후보 7개 개별 세부 품목 검토, 공식 PPI 또는 계약가격으로 대입하지 않음; NAND spot 12/21 이후 새 session 없음. 산업재고 index retry 및 research index 새 링크 0. FINRA 2026-11 최신 동일 월, Z.1 별도 12/10 기존판. BLS CPI·PPI 실제 일정 2027-01-13·14, BEA PCE 01-28, Z.1 03-11, BOK 12/22 기존 발표 주기 확인; H.4.1 다음 예정 12/31 ET, 당회 공표 전. 원표 재다운로드 없음.
- AP 12/30 마감 보도 (https://apnews.com/article/452fc0f1432ad4cb4c2f33d1ca5b34a4) 확인, 기존 다우 FRED/curated 동일 원천과 분리, 신규 저장 안 함. CTA Tickmill 동일 조건 및 Corgi SOX NTM 새 적격 보고 검색에서 확인되지 않음, 다른 기관·기간·후행 P/E 대입 없음. DollarLiquidity 공개 보고 이용과 dataset licence 조건의 차이 있음; 직접 데이터셋 미수집, NDX 선행 P/E 정의/이용조건 검토. 유료 구입 없음, 유료 접근으로 해결된다고 단정하지 않음. 무료 접근 불가·정의 차이만 개별 분리.
- D07 Board RSS 정책 12/30 19:00 UTC FOMC 의사록 신규 발표 실제 확인. RSS release URL과 12/09 회의 원문 링크 일치 확인, 기존 source inventory 보호 1행/빈 목록, 공식 원문 검토 후 한국어 개인 요약 1판 serializable CAS inserted=1 및 독립 exact_matches=1. 신규 Fed brief receipt append(원문·요약 GitHub 미수록), 12/30 자체 정책결정 아님. speech RSS 최신 12/18 동일, 중복 입수 없음.
- V2 대장 completedAt `2026-12-30T22:34:11.398Z` normalized stdout 정확 47/47: 신규 exact 대표 12지표(공식 6, CDX 2, 계정 4), 재사용 5, 미공표/주기전 19, 정의 보류 6, 적격 보도 없음 3, 실제 미점검 2(VIX, HY 직접 원천). 실패 0(대장; 별도 산업재고 원천 재시도 1). 이전 및 당회 정정은 성공 합계 제외. 실제 검증 DB 추가 18문서(공식 6+CDX 2+계정 9+연준 브리핑 1), 독립 exact readback 18/18. 정정 보존 2 제외한 16문서(대표 12지표와 다름). 신규 receipt 공식6/CDX2/ACCOUNT_DAY5/Board1, 실제 신규 영수증 없는 부분월·상하한은 따로 보존.
- 공식 receipt/event/statusView 동일 variant 및 releaseId, collectedAt/status 6/6, manifest 합산 키 67/67 유일(공식·curated·account-day·Fed brief), 원천 값·private key 상태 출력 비노출. normalized V2 및 append-only 대장 검증 성공. 영향 6개 node test 파일 최초 실행 68/69 통과: 기존 전체 화면 통합 합성 DOM fixture에서 최신 히트맵의 `querySelector('svg')` 미지원 오류 1건(실화면 결함 판정 아님). 개별 공식/보관/갱신/연준 브리핑 관련 시험 통과, 화면 전체 연계 완료 또는 수용 주장하지 않음. 최신 UI 변경과 독립적인 기존 fixture 보완 필요(이번 실행은 생산 코드/fixture 수정 없이 저장 영수증 보존). 실제 로그인·복원·서버·휴대폰·트래커 대조 별도, 정식 수용 0/59. TEST/main/2.5/실제 발송/권한·비용·스키마 변경 없음. 원문·관측값·SQL·개인 계정 식별자 및 임시 파일 저장소 미수록.


# 2027-01-01 KST · 정기 07:30 실행 실측 기록 (B222 실행 계약)
- 실행 시작 기준 개발 HEAD [c8cf69d](https://github.com/whsmac/investlab-test-pages/commit/c8cf69d0f772ada3f79473149978b173769e66da), 07:30 KST 게이트 이후 실제 신규 자료 수집. B216 단일 성공행 checkpoint ownerCount=1, candidateCount=keyCount=47, 키 유일성 통과. 모든 신규 자료 tracker intake, 동일 SHA 코드와 승인된 무료 원천, 실제 source clock·기준일·보고/추정/전망 정의 보존. 별도 권리 사전확인 대기 없음, 명시 제한은 유지. 권리/입수시각/관측치 합성 없음.
- B85 사전 checkpoint와 실제 후보 --plan, 사후 checkpoint 성공(메타데이터 전용). 6그룹 10개 실제 후보 단위 compare-new-cycle, 실제 원천 후보 좌표/시각은 아래와 같음. 예정시각이 아니라 실제 입수 확인. 
```json
[
  {
    "group": "treasury",
    "cycle": "2026-12-31",
    "observation": "2026-12-31",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-31T22:30:07.374Z",
    "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612"
  },
  {
    "group": "nyfed-sofr",
    "cycle": "2026-12-30",
    "observation": "2026-12-30",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-31T22:30:07.813Z",
    "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-30&endDate=2026-12-30&type=rate"
  },
  {
    "group": "nyfed-overnight-ops",
    "cycle": "2026-12-31",
    "observation": "2026-12-31",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-31T22:30:07.701Z",
    "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-31&endDate=2026-12-31&operationTypes=Repo%2CReverse%20Repo&term=overnight"
  },
  {
    "group": "coinmetrics-btc",
    "cycle": "2026-12-30",
    "observation": "2026-12-30",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-31T22:30:07.147Z",
    "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-30&end_time=2026-12-30&page_size=2000"
  },
  {
    "group": "crypto-fng",
    "cycle": "2026-12-31",
    "observation": "2026-12-31",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2026-12-31T22:30:09.339Z",
    "sourceUrl": "https://api.alternative.me/fng/?limit=1"
  },
  {
    "group": "h41",
    "cycle": "2026-12-31",
    "observation": "2026-12-30",
    "basis": "publication",
    "confirmed": true,
    "confirmedAt": "2026-12-31T22:30:11.420Z",
    "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261231/"
  }
]
```
- 공식 신규 10/10 개인 SERIALIZABLE full-history/CAS append 및 독립 exact_matches=1: 12/31 H.4.1 실제 날짜판, 12/30 동일 수요일 총자산·국채·지준·TGA 네 항목(표1·5 실제 Wednesday column, 백만 달러, 3개 교차값 일치; weekly average나 change 아님), Treasury 2Y 12/31, NY Fed SOFR 12/30, ON RRP/SRF 대안 12/31 각 1, Coin Metrics BTC UTC 12/30, Alternative.me FNG UTC 12/31. 조회 후 receipt/event 정확 10조각. 기존 공개 화면에 이미 확인된 FNG 12/31 표시 근거와 실제 공식 신규 개인 관측을 구분; 기존 12/31 공포·탐욕 공개값과 대조 일치. BTC 공개 화면판 존재와 개인 저장 영수증 별도. 최신 실제 H.4.1 판 12/31, B85 여섯 그룹 마지막 판 갱신.
- CDX IG/HY 12/30 실제 확정 날짜 각 1건, 동일 JSON 원문 1회 공유, 12/31 관측으로 오표시하지 않음. 기존 최신 개인 history/CAS 독립 exact_matches=1 각 1, tracker-public-report followup과 receipt 동시 append, IG 보고/HY 등가 스프레드 추정·5Y·거래 표본 수 보존. 신규 CDX 2/2, 원표 대량 취득 없음.
- B221 계정 daily-pending 실제 append/별도 verify owners=1, added=expected=verified=8, payload 전체 일치 8/8, recovery items 8 exact. phase15-account-proof exit 0, daily_review=[], yahoo_review_days=[], 실행 창내 ACCOUNT_DAY_RECEIPTS 4개: GIW COMP/SOX 12/31 각각 1, NASDAQ Trader 12/29 1, CoinBoss 12/30 BTC ETF 1. 대장 대표는 COMP/SOX/BTC ETF 3지표. Trader 12/30~31 peer-gap-retry 2일은 해당 원천만 후속 재확인(다른 원천 대입/covered-or-preclose 성공 처리 금지). CoinBoss 12/30 실제 관측 후속 확인, pendingDates 별도 없음; 12/28 기존 정정 이력은 신규 receipt/합계 제외. 연준 FRED WRESBAL/WTREGEN 12/30 각 1개 주간 일평균(수요일 잔액과 분리), DFEDTARL/U 12/31 동일 기준일 쌍 1, GPU Poet 12월 새 부분월 추정판 1, 부수 계정 4개는 별도 개인 보관/정확 readback(일일 정규 종가/종료월 또는 새 공식 정책판 아님); 다음 UTC 월 종료 시 GPU 종료월 확인. 신규 저장 총 20/20(공식 10, curated 2, account 8), 대표 지표 15 및 account 보조 경로 분리. FearGreedFlow CSV/원천 스냅샷 실제 비교했지만 12/30~31 마감 불확정/기존 12/30 원천 불일치 및 정정 검토 2건 후보는 저장/신규/무변경 성공에서 제외(finalCloseConfirmed=false); 원천별 후속 관측 확인. NQ Chief-rich 독립 공개 보조 원천 invalid-source, 12/31 계정 신규 없음; CME 공식 정산으로 오표시하지 않음.
- 실제 공개 자료 공표 점검: BLS CPI 1/13·PPI 1/14, BEA PCE 1/28, Z.1 최신 12/10, 한국은행 PPI 1/20 06:00 KST 예정(실제 발표 아님), FSR 기존 최신, FINRA 최신 11월, 새 원자료 다운로드 없음. HBM SEMIXClub 12/31 no-new-quote, VLSI LTA 및 TrendForce 계약가 12/24·29 기존판 재사용, 새 산업 재고 index retry, 연구 링크 신규 0. DRAM spot 등록 원천 12/31 별도 후보 7개 검토 필요, 생산자 가격지수와 혼합 금지; NAND spot 12/21 기존 동일. FilingsReport SPX/NDX Q3 구성사 매출·순이익률 참고 기존 이력, 공식 성장/전망의 대체 아님; 신규 보관 없음. AP 12/31 마감 보도 확인(https://apnews.com/article/5100e06c7dfd3bae4fc2b18021c0b273), 기존 다우 보관 원천과 별도이므로 정의 보류/신규 DB 없음. Tickmill 동일 조건 CTA 및 Corgi 동일 SOX NTM 신규 적격 보도 검색 미발견. DollarLiquidity 공개 페이지 원천 https://stock.dollarliquidity.com/en/ndx-forward-pe 에서 자료셋/제품 이용 라이선스 조건 유지, 등록 구 CC BY API에 새 직접 요청/값 추가 없음. 별도 유료 필요 가능성 확인되지 않아 결제하지 않음.
- 최신 실제 1단계 SPX·NDX 공통일 원자료 접근 제한 유지, 재요청/우회/합성하지 않음. 현 브랜치의 기존 공개판 문서와 12/28 SPX/NDX/TNX/WTI, 12/24 FX 이전 실제 확인 좌표만 reuse(최신 실제 파일/공통일 확인으로 주장하지 않음). B222 Trader/GIW는 실제 PHASE15_SEEN 및 같은 실행 피어 좌표로 제한 대조. FRED 직접 지수/ICE HY 및 Yahoo ^VIX 실행 환경 기존 차단 우회 없음; VIX와 HY 당회 원천 미점검, VXN 범위 외. Yahoo 공개 표시 12/30 기존 개발 근거와 신규 개인 수집/영수증 구분. M2 별도 경로 신규 판 없음; CFTC 기존 2단계 별도 [8a196d8](https://github.com/whsmac/investlab-test-pages/commit/8a196d80f534d244025a387c16e937a76cd10daf) 12/28 관측 두 행 실제 별도 저장·exact readback 확인, 재요청·재저장 없음; 기관 매수 일별 값 대체 금지.
- Board RSS policy 12/30(회의록), speech 12/18 기존 최신 동일 각 1회 실제 확인, 신규 원문/요약/개인 저장 없음. 정책금리 실제 효력일 변경 없음; 12/31 동일 하한·상한 계정 쌍은 공식 변경판과 분리.
- V2 정확 47개 대장 `2026-12-31T22:33:11.955Z` normalized stdout append: 신규 exact 대표 15, 기존 근거 재사용 5, 미공표/주기전 15, 정의 보류 6, 적격 보도 없음 3, 원천 실패 1(NQ), 미점검 2(VIX/HY). 정정 후보·불확정·별도 보조 항목은 신규 성공에 합산하지 않음. 기존 14판 불변, 신규 15번째 판. 새 공식 receipt/event/statusView 10/10 일치, manifest 80/80 키 유일, 실제 receipt collectedAt과 성공 상태 로컬 연계 검증 및 사후 checkpoint 실행. 영향을 받는 기존 5개 node test 파일 1회 실행 64/65; 실패 1은 합성 fixture의 고정 '2027-01-01'이 실제 KST 당일이 되어 더 이상 미래가 아닌 날짜 경계(실제 적재/보호 로직 실패 아님). 이 fixture만 retrievedOn 다음날 동적 미래일로 수정, 해당 단일 회귀 재검증 1/1 통과; 제품 보호 로직·저장 자료 변경 없음, 전체 스위트 재실행 안 함. 실제 사용자 로그인/서버/실기기 복원 및 최종 수용은 별도(0/59). TEST/main/2.5/실발송/권한/비용/스키마 변경 없음. 원문/관측 수치/쿼리/사용자 식별자/임시파일 GitHub 미수록.


# 2027-01-02 KST · 정기 07:30 실행 실측 기록 (B222 실행 계약)
- 실제 시작 기준 개발 HEAD [d9898d1](https://github.com/whsmac/investlab-test-pages/commit/d9898d107d75b5a91dfc03a111dac826ace49383), 07:30 게이트 이후 원천 수집. 동일 HEAD 코드, tracker intake, B216 보호 singleton checkpoint ownerCount=1, candidateCount=keyCount=55, 키 유일성 통과. 1월 1일 미국 신정 휴장: [Nasdaq 거래 달력](https://www.nasdaq.com/market-activity/stock-market-holiday-schedule?display=b2b), [NYSE 달력](https://www.nyse.com/trade/hours-calendars), [NY Fed 휴일표](https://www.newyorkfed.org/aboutthefed/holiday_schedule.html), [Board 달력](https://www.federalreserve.gov/newsevents/calendar.htm) 실제 확인; Board 1/1 통계 발표 1/4로 이월. NYSE 이전 URL 302는 원문 성공으로 세지 않고 거래소 공개 달력 근거로 휴장 확인. Treasury 2Y 및 NY Fed ON RRP/SRF 1/1 신규 운용/시세 없음, SOFR 12/31 기준일 다음 영업일 공표 전, 신규 요청하지 않음. H.4.1 12/31 발표 기존 네 항목 재사용, 1/7 예정 이전으로 신규 날짜판 요청 안 함. 다른 관측일로 추정 금지.
- B85 사전 checkpoint / 실제 신규 후보 --plan / 사후 checkpoint 정상 실행. 실제 후보 두 그룹(메타데이터, 원문 수치 아님):
```json
[
  {
    "group": "coinmetrics-btc",
    "cycle": "2026-12-31",
    "observation": "2026-12-31",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2027-01-01T22:30:07.956Z",
    "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-31&end_time=2026-12-31&page_size=2000"
  },
  {
    "group": "crypto-fng",
    "cycle": "2027-01-01",
    "observation": "2027-01-01",
    "basis": "observation",
    "confirmed": true,
    "confirmedAt": "2027-01-01T22:30:07.281Z",
    "sourceUrl": "https://api.alternative.me/fng/?limit=1"
  }
]
```
- 공식 Coin Metrics BTC UTC 12/31 완료일 1행, Alternative.me FNG UTC 1/1 공식 1행, 각각 이전 저장보다 새로운 날짜, 기존 정확 보호 history 한 행 전체와 비교; SERIALIZABLE/CAS append inserted=1 및 독립 verify exact_matches=1 각 1. 신규 공식 receipt/event 2/2; 공표시각 미확인 null. 이전 저장판 또는 공용 표시판 재요청 없음.
- CDX IG/HY 12/31 확정 관측 실제 확인. 동일 1회 JSON 원문 재사용(2027-01-01T22:30:32.116Z), 새 5Y 만기와 거래 표본 수, IG 보고·HY 등가 스프레드 추정, 원천/관측일 보존. 신규 followup과 receipt 2/2 동시 append, 각 보호 실제 history/CAS와 독립 exact_matches=1, 1/1 휴장값을 12/31에서 이월하지 않음. 별도 원표 또는 가격 지수 대량 취득 없음.
- B221 계정 신규 후보 묶음 5문서: append owners=1/added=5, 별도 verify owners=1/expected=verified=5, payload 전체 일치, recovery_items 모두 exact. phase15-account-proof exit 0, daily_review 및 plan review nq@2026-12-30, yahoo_review_days=[]; NQ 정정 12/30 1건 별도 보존, 신규·무변경 성과와 새 영수증에서 제외. 당회 신규 exact ACCOUNT_DAY_RECEIPTS 2: CoinBoss 12/31 ETF 집계(12/30 저장 이후 실제 후속 관측, 미확정 trailing zero 없음), Chief-rich NQ 12/31 연속물 2차 관측(전일 invalid-source 후 실제 성공, CME 정산 대체 아님). NQ 동일 날짜 정정 이력은 구분. 두 추가 별도 계정 문서: GPU Poet 2026-12 종료월 실제 보도 판(12/31 UTC 23:59:59 유효 범위 명시, H100 PCIe 80GB eBay 호가 추정) 1, FRED DFEDTARL/U 1/1 동일 날짜 하한·상한 쌍 1(정책 변경 효력일 아님). 1월 GPU 부분월 URL은 도달했으나 파서 정의/범위 검증 실패(gpu-month), 12월 종료월 저장과 별개로 새 부분월 재확인; GPU 종료월 receipt 형식은 ACCOUNT_DAY 대상 아님. WRESBAL/WTREGEN 12/30 주간 일평균 기존판으로 새 요청 없음. 실제 9/9 DB 문서 append/readback (공식 2, curated 2, account 5), 정정 1 제외 8건(대표 6지표+보조 계정 2).
- B222 실제 GIW COMP/SOX 12/31 계정 checkpoint 및 기존 receipt + 1/1 거래소 휴장 근거로 양쪽 GIW 재사용(동일 원천 반복 호출 없음, 새 영수증 없음). Trader 2026 파일만 실제 재확인, 최신 12/29 유지; 실제 GIW 저장 키와 대조한 12/30~31 peer-gap-retry 2일은 Trader 원천에서만 보완, 휴장 2027 파일 요청하지 않음. 대장 Nasdaq는 이전 공백 때문에 failed, SOX 1/1 not-due. SPX·NDX 공통일 1단계 원자료 접근 기존 제한과 최신 확인 불가 유지, 과거 12/28 SPX/NDX/TNX/WTI, 12/24 FX 실제 기존 좌표만 reuse. 현 브랜치와 main GitHub tree에 해당 최신 Pages 산출물 없음, 접근 제한 우회·새 원천 이중 조회 없음. PHASE15_SEEN 그대로 사용; 실제 최신 GIW 저장 좌표는 계정 재사용 입력에 지정. 원천 공유는 기존 guardedLoader 동일 URL 1회 cache, 공식 FNG 별도 요청 1회, raw 중복 없음.
- CNN FearGreedFlow CSV/스냅샷 비교 실제 응답의 UTC 1/1 tail은 NY 12/31 스냅샷과 날짜 경계 불일치, finalCloseConfirmed=false. 12/30~31 이전 충돌·미확정 및 휴장일 1/1 행 후보 총 3개 미저장, 성공/합계/receipt 제외; NQ와 구분. Yahoo ^VIX·ICE HY 직접 경로 이전 환경 접근 제한을 재시도하거나 우회하지 않음; 12/31 미처리 남아 둘 다 not-checked, VXN 범위 외. NDX 선행 P/E 공개 페이지 12/31 표시와 dataset licence 제한 실제 확인, 기존 CC BY API 정의/이용조건 차이로 신규 개인 데이터셋 기록 없음. 유료 필요 여부 미확인, 비용 없음.
- BLS CPI 1/13·PPI 1/14, BEA PCE 1/28, 한국은행 1/20 06:00 KST 예정 실제 일정, Z.1 12/10 발표판 기존 동일. 새 원자료 없음. 연도 전환으로 BEA next-year 화면에서 해당 판 확인 안 되어 [현재 일정](https://www.bea.gov/news/schedule) 1회 실제 200, 2027-01-01T22:30:57.187Z 확인(12월 PCE 1/28), 기존 XLSX 미요청. FSR 기존 최신/no-new-edition; FINRA 11월 기존, FactSet 연말 전망 index no-new-preview-link. HBM SEMIXClub 1/1 no-new-quote, VLSI LTA 신규 없음, TrendForce 계약가 기존 발표판 재사용; 산업 재고 index retry, 연구 새 자료 없음. DRAM 12/31 기존 spot 별도 후보 7 / NAND 12/21 기존 session, BOK 생산자 가격지수와 혼합 금지. FilingsReport SPX/NDX 2026Q3 기존 참고, 새 전망/이익성장 대체 없음. Tickmill 동일 Goldman CTA 조건 및 Corgi 동일 SOX Bloomberg NTM 신규 적격 보도 검색 미발견. 다우 1/1 실제 휴장으로 새 보고 저장 없음. M2/CFTC 별도 2단계 HEAD [8a196d8](https://github.com/whsmac/investlab-test-pages/commit/8a196d80f534d244025a387c16e937a76cd10daf) 기존 동일, 12/28 CFTC 저장 재요청·재저장 없음.
- Board RSS policy 12/30 회의록, speech 12/18 기존 최신 동일 각 1회 실제 확인. 원문/요약 재다운로드·개인 쓰기 없음. FOMC 목표 범위 변경 효력일 신규 없음.
- V2 대장 `2027-01-01T22:32:57.449Z` 정확 normalized stdout append. 47/47 행: 신규 exact representative 6, 기존 근거 재사용 5, 미공표/주기전 25, 정의 보류 4, 적격 보도 없음 3, 실패 2(Trader 누락 및 GPU 1월 부분월), 미점검 2(VIX/HY). 횟수는 단순 자료 취득과 DB 정확 readback, 보조 자료, 이전 정정 분리. 신규 공식 receipt/event/statusView 동일 id/variant/releaseId 및 collectedAt 2/2, manifest 86/86 키 유일, 로컬 상태에서 개인키/원천 관측값 노출 없음. 이전 15판 불변, 새 16번째 판. 영향 5개 node test 파일 1회 실행 64/65: 통합시험 1건은 임시 checkout의 기존 SEC 보조 모듈 import 누락(코드/실데이터 결함 아님). 동일 SHA의 누락 모듈을 가져온 뒤 해당 시험만 1/1 통과, 전체 스위트 중복 재실행/제품 코드 수정 없음. 사용자 로그인·실제 서버·실기기 복원 및 정식 수용 별도(0/59); TEST/main/2.5/발송·비용·권한·스키마 변경 없음. 원문/관측값/개인 식별자/SQL/임시 자료는 GitHub에 기록하지 않음.
