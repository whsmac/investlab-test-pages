# B141 — 공개 전망 판본 및 특정 시리즈 개별 관측 추가
2026-12-28 KST. B140 020215b8dd01015f70e1102c2482abfe2434229f 기준. 서버 실행·실제 화면/형님 트래커 누적 기록 실대조 및 실환경 수용 판정은 Hansuk 검증 시점까지 보류. 재검증 반복 없이 개별 자료 확보 우선.

## 신규 11행 / 4개 지표
- FactSet Earnings Insight의 [12/11 발표판](https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121126.pdf) 및 [12/18 발표판](https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf#page=1) 직접 확인: S&P500 향후 12개월 예상이익 배수 2건, CY2027 이익/매출 성장률 전망 각 2건, 12/18 순이익률 전망 1건. 개별 숫자 사실만 개인 보관; 원문/도표/전체 이력 복제 없음. 발표판 날짜이며 가격 관측 일시가 아님; 전망은 확정 실적이 아님.
- [Yahoo Finance NQH27.CME](https://finance.yahoo.com/quote/NQH27.CME/history/) 검색 색인에서 12/23 및 12/24 거래일 Close 2건 확인. 직접 페이지 재열람 오류를 보관 노트에 명시; NQ=F 연속선물·CME 정산값과 다른 2027-03 특정 월물이고 자동 롤/연장 연결 금지. 진행 중인 12/28 시세 제외. 정확한 발표일/정산시각 미확인.
- Equibles FRED BAMLH0A0HYM2: [12/21 관측](https://equibles.com/economicdata/bamlh0a0hym2/2026-12-21), [12/22 관측](https://equibles.com/economicdata/bamlh0a0hym2/2026-12-22) 개별 수치 2건. % 단위, 관측일과 미확인 발표일 분리. ICE 원천 역사 데이터셋 복제/수집 자동화 없음.
- 모든 자료는 private-descriptive-only, 모델 입력/PIT 적격 false. 실제 조사 원천의 다른 정의를 기존 값으로 대체하거나 업데이트 정상 판정으로 승격하지 않음. NQ 타 만기, 무단 연속물, HY 단위 오류, 추정과 관측 혼동 차단. 날짜·정의·원천·판본·개별 링크 그대로.
- B140 6개와 B141 4개 = 우선 미연결 15개 중 10개에 2점 이상 독립 단기 보조 이력; B141 다점 묶음 5개 (동일 지표 내 이익/매출 전망 분리), 순이익률 단일 점. 온라인 장기 그래프 연결 32/47 유지; 15개 원래 장기 부족을 완료로 변경하지 않음.
- 나머지 5개 장기 부족 중 CTA 동일 시나리오(연금/변동성제어 합산과 다름), SOX 예상 P/E 정확 제공자/정의, Nasdaq100 CY2027 성장/마진 동일 전망판, HBM 동일 세대·용량 계약/보도(시뮬레이션 이력 아님), GPU 동일 SKU·표본 기준(다른 호가 분위수/중고 가격 혼합 금지)의 비교 가능한 복수 판본을 이번 공개 조사에서 추가 확인하지 못함. 기존 개별 기록 유지; 실제 트래커의 출처·정의·기준일에 맞춰 다음 대조에서 보완. Muse는 읽기 전용으로 이 5개 출처/판본 확인 분담 가능.

## 실제 저장·복원 근거
기존 TEST research_reference append-only 경로, 기존 동일 소유 앵커 3/3·RLS/FORCE 조건. 새 문서 1개, 11행 저장. 기존 2문서 보존. 별도 SQL 재조회 새 receipt_count=1, exact_payload=true, total_rows=55, total_receipts=3, owners=1. 새 payload 실제 로컬 투영 11행, 6묶음(5개 다점), 4개 지표 확인. 사용자 인증/실제 화면과 기존 전체 누적 자료 통합 복원은 아직 별도 검증 대상.
- Receipt: `phase15_daily_report_facts_20261228_11475eac6063ab9d`
- SHA-256: `11475eac6063ab9d06b56c46bbe6ec98e989abaf3dec17acb9ab23ea8b606382`
- 수집 시각: 2026-12-28T13:16:14.192Z
- 실제 사용자 식별/개별 값/전체 원문은 GitHub에 저장하지 않음.
- 등록 59/59, 값 연결 47/47, 정식 장기 32/47, 계약 공개 원천 발표표 11/11(2 보고/9 E/F), 트래커 원표 동일 연결 0/11, 정식 수용 0/59, 354칸/현 근거 수용 불가 41칸 유지.
- TEST 배포·main 병합·권한·DB 구조 변경·실발송·정기수집 일정 변경·2.5 개발 없음. 기존 TEST 개인 보관 경로 append만 수행.

- 전체 회귀시험 314/314, 실패 0. B141 신규 2개 테스트로 만기/종가/단위 및 발표판 구분, 354칸 유지와 단기 이력 합계를 확인.
