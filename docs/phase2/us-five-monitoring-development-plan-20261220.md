# 미국 5대 모니터링 지표 — Hansuk 2026-12-20 개발계획 (841차)

## 확정 범위·기준선
미국 하이일드 스프레드, 미국 M2, 공포지수(VIX), 미국 신용잔고(margin debt), 미국 기관 매수도 현황은 필수 수집·모니터링 및 시장 예측/분석 지표로 명시한다. 한국 지표 없음. 매일 아침 보고 기능 추가 없음. 기존 알림·이메일 정책 변경 또는 실행 없음. 실제 취득·반복 실행·모델 적용은 각각 권리와 승인에 종속.

[별도 보완 요구사항 등록부](us-five-monitoring-requirements-20261220.json): 5개 US-MON-01~05, 모두 개발/운영 검증 대기. Muse 잠정 분류 정정: [14-2 승인 원문](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-14-2-pilot-40-indicators.md)에 I01 M2SL·I10 VIXCLS·I13 BAMLH0A0HYM2·I25 FINRA 명시. 23-221도 M2·신용스프레드·VIX·신용융자 언급. 17·21·27 기존 기관 공시/전망과 연결하되 일별 미국 기관 매수도 현황의 측정 정의·한계·검증은 별도 보완한다. 기존 4개 강화 + 1개 신규 명시적 범위; 기존 587개 요구사항·40개 지표 원본·가속 큐 유지, 별도 추적 및 중복 완료 계상 금지. 개발완료 150/587, 운영수용 0.

2000-01-01 이후, 최근 3년 우선. A-01 적법한 기존 확보 자료 먼저. A-05~A-15·OP-01~57 hold. A-05 신규 외부 수집, A-10 자동 반복 수집 모두 미승인·미실행. 실제 DB, 개인자료, 이메일, TEST/main, 운영 모델, 결제, 자격증명, 권한 변경, 초과 파일 업로드 금지.

## 원천 정의·공표·시차·권리·활용
2026-12-20 공식 원천의 설명/이용조건 메타데이터만 확인. 데이터값 수집·실증 미실행. 아래 빈도는 향후 허용된 수집 목표이며 실행 일정이 아니다.

| ID | 정의·원천 | 목표 공표 주기·시차 | 활용 및 권리 제한 |
|---|---|---|---|
| US-MON-01 미국 하이일드 스프레드 | ICE BofA US High Yield Index 옵션조정 스프레드(OAS): 미국 투기등급 회사채와 미 국채 곡선 대비 옵션 조정 수익률 격차. %p, bp는 ×100. [FRED BAMLH0A0HYM2 (ICE Data Indices)](https://fred.stlouisfed.org/series/BAMLH0A0HYM2) | daily — 영업일 기준 일별 종가 관측; 공표는 다음 영업일일 수 있으며 실제 최초 게시·정정 시각 확인 전 당일 가용 처리 금지. 2026-04 이후 FRED 제공 기간 최근 3년 제한 공지. | 신용 스트레스 확대·축소, 변화속도·지속성, 과거 분포와 비교; D3/D4/D5/D7의 위험 가설, 가격 기준 대비 증분 기여 검증. ICE/FRED 자료별 권리 확인. 제한적 내부 사용, 재배포·제품화 금지; 저장·가공까지 허용인지 확인 전 보류. 무료 여부와 사용 허락 별개. |
| US-MON-02 미국 M2 | 미국 M2 통화량: M1 + 소액 정기예금 + 개인용 머니마켓펀드 등 H.6 정의, FRED M2SL 계절조정 월평균 잔액(십억 USD). [Federal Reserve H.6 / FRED M2SL](https://www.federalreserve.gov/releases/h6/) | monthly — 통상 넷째 화요일 13:00 ET 월간 발표(변경·휴일 가능), 전월 기준 약 3~4주 시차. ALFRED vintage 일자만으로 장중 시각 단정 금지. | 월별 유동성 변화(MoM/YoY), 긴축·완화 국면 및 중장기 시나리오; 공표 지연 반영, 신호 중복·구조변경 검증. A-01 기존 적법 확보 M2 자료 우선; 자료별 공표본·수정 이력·출처 조건 확인. 공공 접근이 무제한 이용 허가는 아님. |
| US-MON-03 공포지수(VIX) | Cboe VIX: S&P 500 옵션이 내재하는 향후 30일 기대 변동성의 연율화 지수. 방향 예측 아님. [Cboe VIX Historical Data / FRED VIXCLS (기존 원문)](https://www.cboe.com/tradable_products/vix/vix_historical_data) | daily — 미국 거래일 일별 종가; 공급자 마감/실제 게시·수정 시차 확인. 관측일을 공표시각으로 간주하지 않음. | 장기 설계상 변동성 국면·급변·지속성의 설명 및 예측 기여 가설. 현재 A-01에서는 독립 기술적 검토만; 다지표 결합·특징 생성/백테스트·모델 적용은 권리 확대 및 별도 승인 전 금지. docs/phase2/cboe-source-rights-review-20261215.json 엄수: 기존 개인 단일 보유 VIX/VXN만 오프라인 비상업적 독립 메모리 내 기술적 검토. 원자료/파생값 외부저장·전송/재배포, 교차출처 대조·수정, 모델·경보·실운영, 상품·파생지수/상품 금지. FRED VIXCLS 신규 사용 미승인. VXN은 기존 보조지표이지 이 다섯 지표의 추가 항목 아님. |
| US-MON-04 미국 신용잔고(margin debt) | FINRA Rule 4521(d) 증권 신용계좌 고객 차변 잔액 합계, 마지막 영업일 결제일 기준(백만 USD). [FINRA Margin Statistics](https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics) | monthly — 월별, 기준월 후 대체로 다음 달 셋째 주. 실제 공표시각·변경 확인. 2010-02 이전 별도 NYSE/FINRA 집계 체계와 2021 전후 보고조건 확인. | 신용 레버리지 축적·축소 및 변화율; 가격·신용 스트레스 해석 보조, 구조 단절·경기 국면·선행성 별도 검증. 공개 표/Excel 원천의 저장·가공·이용조건 사전 확인; 새 파일 및 자동 접근 보류. |
| US-MON-05 미국 기관 매수도 현황 | CFTC TFF ES·NQ Futures Only 자산운용사/기관 순포지션 변화 (현물 순매수액 아님). [CFTC](https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm) | 기존 주간 / 2026-12-16 이후 주 2회; 실제 최초 공개 증빙 필요. | D6 및 D3/D4/D5/D7에서 ES/NQ 분리, 실제 현물·일별 기관 거래 미확보 표시. |

### 기관 매수도 후보 (일별 무료 포괄 원천 미확인)
| 후보 | 주기·시차 | 해석 한계 |
|---|---|---|
| [SEC 13F](https://www.sec.gov/rules-regulations/staff-guidance/frequently-asked-questions-about-form-13f) | quarterly; 분기말 이후 최대 통상 45일 제출기한; 실제 공시 acceptance·수정/지연 확인 | 보고 대상 기관의 특정 롱 보유, 숏·비대상 자산 제외; 주식 수 변화는 실제 매매·금액·일별 흐름 아님. |
| [CFTC TFF/COT](https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm) | 기존 weekly: 화요일 기준 금요일 15:30 ET; 2026-12-16부터 semiweekly: 월요일 기준 수요일, 수요일 기준 금요일 15:30 ET (휴일 변동, 최초 새 주기 기준 12-14). [공식 변경 공지](https://www.cftc.gov/PressRoom/PressReleases/9336-26) | ES/NQ 선물 asset manager/institutional 순포지션 및 변동; 현물 기관 매수도 아님, 분류 변화 검토. |
| [Federal Reserve Z.1](https://www.federalreserve.gov/releases/z1/) | quarterly; 분기 종료 약 10주 후 | 부문별 주식 거래흐름/잔액 구분; 기관 범위·거래계열 정의 확인. |
| [ICI fund flows](https://www.ici.org/research/stats/combined_flows) | weekly; 통상 기준 주 다음 주 추정, 월별 실제 자료 별도 | 혼합 개인/기관 펀드 설정·환매 추정치, 주식 실제 기관 매수/매도 아님. |
| [FINRA OTC transparency](https://www.finra.org/filing-reporting/otc-transparency) | delayed-weekly; 등급별 지연 주간 거래량 | 총 거래량이지 매수/매도 방향과 기관 신원 아님; 순매수 지표로 채택하지 않음. |
| [Licensed institutional transaction feed](https://www.nyse.com/data-products) | daily-candidate-unverified; 계약·상품별 별도 확인 | 일별 포괄적 무료 공개 원천 확인되지 않음. 거래소 일반 거래자료만으로 기관 식별 불가; 유료 계약/접근 금지. |

846 확정: CFTC ES/NQ만 대체 수급 지표로 선택. 다른 후보는 아래 과거 비교 기록에 한정, 수집하지 않는다.

권리 참고: [FRED legal](https://fred.stlouisfed.org/legal/), [ALFRED](https://fred.stlouisfed.org/docs/api/fred/alfred.html), [Cboe terms](https://www.cboe.com/terms/), [Cboe use of content](https://www.cboe.com/use-of-content/), [FINRA terms](https://www.finra.org/terms-use), [SEC API/접근정책](https://www.sec.gov/search-filings/edgar-application-programming-interfaces). 기존 [Cboe 권리 판정](cboe-source-rights-review-20261215.json) 우선. 기존 VIX/VXN 개인 단일 보유 자료의 오프라인 비상업적 독립 메모리 내 기술검토만 허용. 원자료/파생값 외부저장·재배포·교차자료 비교·수정/결합·모델 및 경보·상품·파생지수/상품 금지. 신규 소스/확대 활용은 사용권 및 별도 Hansuk 승인 이후. VXN은 기존 보조지표이며 다섯 지표에 추가하지 않는다.

## 미래정보 누출 방지 설계 (구현 예정)
공통 저장 필드: `observationStart`, `observationEnd`, `publishedAt`, `publishedAtPrecision`, `sourceTimezone`, `collectedAt`, `verifiedAvailableAt`, `sourceProvider`, `seriesId`, `sourceUrl`, `evidenceRef`, `vintageId`, `isRevision`, `supersedesVintageId`, `unit`, `frequency`, `rightsStatus`, `qualityStatus`. 원본 시간대와 정밀도 보존, UTC 비교. 권리 허용 여부를 먼저 확인; 저장 금지 자료에 일반 저장 규칙 적용 금지.
- 역사 연구의 정보 가용시각은 실제 공표와 독립 입증된 당시 실제 가용시각 중 늦은 시각; 실운영/replay는 수집시각까지 포함한 최댓값. 의사결정 시각 이후 값 사용 금지. 당시 공개 입증 없는 나중 수집 자료는 백테스트 입력 차단.
- 검증된 날짜만 있으면 원천 시간대 해당 공표일 종료를 보수적 상한으로 사용, 당일 장중 제외. 날짜/가용 시점 불명은 역사 분석 입력 차단. 예정 발표시각·기준일로 최초 가용성 단정 금지.
- 원공표/수정본 보존 및 당시 가용 최신 vintage 선택, 소급 수정 금지. 최신 수정본만 있으면 기술통계 한정. 월간/분기 값은 공표된 최종값의 기준·공표일·경과시간(노후/누락/충돌) 표시, 일별 자료 보간/생성 금지.
- D1 기존 vintage/품질/승인 gate 재사용, D3·D4·D5 위험·유사패턴·전망, D6 기관 현황, D7 성과 비교, D10 개별 인수. 같은 원자료/위험 중복 가중 금지; 실제 모델 및 가중치 변경 없음.
- 필수 자동검증: 공표 직전·직후, 수집 지연, 날짜 정밀도, 시간대/휴일/월말, 과거·수정본 구분, 결측/노후, 권리·A-05/A-10 차단, 기관 실제 거래와 대체 계열 명칭 분리. 844차까지 로컬 기능·합성검증 및 직접 H.6/TFF 기술적 오프라인 검토 완료. 실제 최초 공표/가용시점 증거·예측 실증·운영 검증 미완료.

## 수집 승인 안건 (전부 미승인·미실행)
| ID | 1회 범위 제안 |
|---|---|
| US-MON-01 | A-05/HY: ICE/FRED 개발 목적 이용권 확인 전 수집·수치 처리 보류. 적법한 별도 원천과 범위를 제안한 뒤에만 1회 승인 가능. |
| US-MON-02 | A-05/M2 보완: 기존 자료 불충분할 때만 직접 Board H.6 원발표·수정본 최근 36개월 1회 범위 별도 승인; ALFRED 개발 사용은 제공자 목적별 권리 확보 전 금지. |
| US-MON-03 | A-05/VIX 보류: 신규 수집 요청 전 사용권 확대 확인. HANSUK 별도 승인 후 Cboe 또는 FRED 중 1개 정식 적법 경로·최근 3년 1회만 별도 제안. 현재 신규 수집 없음. |
| US-MON-04 | A-05/FINRA: 공식 단일 Excel/표 1회, 최근 36개월 우선. 원천이 전체 파일만 제공하면 불가피한 수신 범위를 승인안에 명시, 2000년 이전 분석 제외; 무단 재배포 금지. |
| US-MON-05 | B안 CFTC ES/NQ만; 845 1회 승인 소진. 추가 구간·공표 증빙은 별도 A-05 승인 필요. 13F 수집 제외. |
| A-10 반복 | HY·VIX 일별, M2·FINRA 월별, CFTC 주 2회. 이번 승인 범위 아님; 조건·권리·실행 별도 승인 필요. |

초기 선택안(844차 정정): 기존 FINRA 동일 파일을 먼저 검토하며 권리 미확인으로 수치 처리 금지. HY의 FRED/ICE 개발 사용은 목적별 권리 확대 전 금지; 별도 적법 원천의 1회 취득은 승인 대상, M2는 기존 자료·공표본 확인 우선, VIX 신규는 사용권 확대 전 보류. 기관은 13F 명단/분기와 CFTC 후보 채택을 각각 확정. Z.1/ICI 등 별도 범위. 2000년까지 확대는 필요성 및 범위 재승인. 유료 이용·반복 작업 생성 없음.

## 다음 단계·분담
- A-01: 기존 파일 목록·날짜·출처·권리·vintage 증빙 일괄 대조. M2 최신 개정치만 있으면 기술통계; VIX/VXN 기존 좁은 권리 내 독립 검토만. 실제 데이터 존재/시점/실증 미확인.
- 기존 point-in-time 기능·권리 차단 점검 및 누락된 로컬 기능/합성 테스트 묶음 개발. 실증 P3 및 승인 P4와 격리; 이 보완 등록부는 가속 큐 총계를 변경하지 않는다.
- Muse 분담 가능: 기존 파일 인벤토리·공표/vintage 증빙 대조, 기관 후보 명단·권리 메타데이터 정리, 로컬 테스트. 승인 초과 수집·공유·업로드·권한 변경 금지. ChatGPT: 설계·차단 로직 및 완료 판정.


## 844차 공식 원천 재확인 및 기존 자료 활용 (2026-12-20)

[기존 자료 인벤토리·권리·품질 참조](us-five-existing-inventory-844-20261220.json). [CFTC 공표 변경 공식 공지](https://www.cftc.gov/PressRoom/PressReleases/9336-26): 2026-12-16부터 모든 COT(TFF 포함) 주 2회, 12-14 기준 첫 보고; 이전 주간과 분리. 실제 공개일시는 일정만으로 확정하지 않는다. ES 13874A/NQ 209742 FUTURES ONLY 자산운용사/기관 포지션의 기준일 스냅샷, 마이크로/통합·실제 현물 순매수와 동일시 금지.

[FRED/ALFRED 이용조건](https://fred.stlouisfed.org/legal/terms/)의 소프트웨어/AI 개발 사용 제한을 소스 목적별로 엄격 적용, 개인 연구 허용을 프로그램 개발에 확대하지 않음. FRED/ALFRED 기존 숫자 처리 및 개발 입력 차단; 직접 Board H.6 [공개정보 권리](https://www.federalreserve.gov/disclaimer.htm) 및 CFTC [공개정보 정책](https://www.cftc.gov/sites/default/files/cftc/cftcprivacy.htm), [TFF 보고서 메타데이터](https://publicreporting.cftc.gov/Commitments-of-Traders/TFF-Futures-Only/gpe5-46if/about_data) 대조 후 기존 사용자 업로드 직접 원천의 기술적 오프라인 검토만 실시. 원본 독립 인증·공표시점 미확인; 값/파생값 공유 및 실제 모델 금지. H.6 직접 CSV 322월, 최근 35월; 기존 TFF ES/NQ 각 1070개, 최근 155개, 최신 2026-12-08. 새 주기 자료 없음. FINRA 두 XLSX 동일 확인, 열 정의 확인, 목적별 이용조건 미확정으로 수치 처리 보류. 관련 약관 공식 원문 확인되지 않았으며 TRACE/entitlement 용도 조건을 해당 데이터에 전이하지 않는다. 기존 파일 검토가 먼저이고, 신규 1회 확보는 부족·권리 입증 후 별도 A-05 승인안. A-10 및 나머지 모든 hold 유지. 실제 값과 파생 수치 외부 기록 없음; 집계는 품질/계산 가능 범위만.

## 845 승인 및 결과 (2026-12-20)
[분리 승인 및 소진 기록](us-five-one-time-approval-845-20261220.json): 최근 36개 H.6 공표 표기 및 3개 연례 수정 공지 확인, CFTC ES/NQ 12-14·12-16 총 4개 개인 오프라인 관측치 확보. 실제 최초 공개·수정 연쇄 및 최근 3년 전수 공표 증빙 불완전, 실제 시점·모델 입력 차단. FRED/ICE 개발 목적 이용권 미해결, FINRA 목적별 이용조건 접근 불가로 해당 수치 미수집. 13F 기관 대상 결정 및 별도 승인 대기. 사용자 1회 승인 소진, 범위 외 모든 수집 및 반복 수집 보류; 새 승인 전 재사용 불가. 실제 수치 GitHub 저장 없음.

## 846 B안 확정 (Hansuk 2026-12-20)
US-MON-05는 CFTC TFF Futures Only ES 13874A/NQ 209742 자산운용사/기관 순포지션만 별도 계열로 사용한다. 위 841~845 후보 비교·승인 결과는 역사 기록이며 13F는 선택 대상 및 신규 수집에서 제외한다. 실제 현물 순매수 또는 일별 거래로 해석하지 않는다. 845 1회 승인 소진·재사용 금지; 추가 공개 증빙이나 관측 자료 취득은 별도 승인 요청. 실제 가용성/공표시점 검증 전 값 연결·실제 예측/백테스트 금지. A-01 및 기타 hold 유지, 매일 아침 보고 없음.


## 919차 최신 Hansuk 승인 변경 (2026-12-21)
[안건 1~5 공식 승인 원장](hansuk-approval-1-5-20261221.json) 우선. 반복 수집 및 실제 DB 쓰기 승인(권리·PIT·개인 격리 조건), 이전 841~846의 당시 미승인 표기와 845 소진 이력은 보존. VIX/VXN 오프라인 전용, HY/FINRA 미해결 권리, 13F 금지, 실제 모델/이메일/TEST/main/공동·회원·기타 Hold 유지. 승인 자체는 실제 실행 및 검증 완료가 아니다.
