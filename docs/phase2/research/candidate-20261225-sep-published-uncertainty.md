# 21-14 · 22-11 SEP 공개 역사적 오차범위 및 참가자 위험판단
2026-12-25 KST. 직전 [11cc44a](https://github.com/whsmac/investlab-test-pages/commit/11cc44a33124944ae38a5b3a6c1c771db9a275ec) [UI Chromium 181/181 실패0 skip0](https://github.com/whsmac/investlab-test-pages/actions/runs/51724393000/job/159898452991), [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51724392994), [D5](https://github.com/whsmac/investlab-test-pages/actions/runs/51724393011) 성공. 17-1·17-7 판정 잔여(실제 전망/보유·거래 및 독립 주체 관계 실증, 5탭 전체) 불변.

27-29 승인 보관 SEP PDF 두 판본의 필요한 16쪽 표 2 및 10~12쪽 그림 4.A~C 하단만 신규 추출. [2026-09-16 연준 PDF](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20260916.pdf) SHA256 489f33b935f397ba850714f39924d50f12bf76531387da69bc8183ebe22e67d9, [2026-12-09 연준 PDF](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20261209.pdf) SHA256 18f74c420102c9042b043ff6cac42fe4a7d963aab4f5f7a89950fe9e92d66866. 기존 저장본만 재사용; 신규 원자료 수집·DB 변경·권한 확인 반복 없음. 기존 SEP PDF 추출 도구와 동일 PyMuPDF 1.26.6 사용, 새 외부 API/의존성 없음.

## 표 2, 단위 %p (RMSE 반폭), 2026/2027/2028/2029년
| 변수 (출처 각 PDF 16쪽) | [2026-09-16 가을](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20260916.pdf#page=16) | [2026-12-09 겨울](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20261209.pdf#page=16) |
|---|---|---|
| GDP 성장률 | 1.4 / 1.8 / 2.1 / 2.3 | 0.9 / 1.8 / 2.1 / 2.3 |
| 실업률 | 0.5 / 1.3 / 1.9 / 2.1 | 0.2 / 1.1 / 1.6 / 2.0 |
| 전체 CPI | 1.0 / 1.7 / 1.8 / 1.7 | 0.3 / 1.5 / 1.5 / 1.7 |
| 단기금리 | 0.5 / 1.7 / 2.3 / 2.8 | 0.1 / 1.3 / 2.0 / 2.3 |

두 표의 주석(각 링크 16쪽): 2006~2025년 여러 민간/정부 예측자의 계절별 역사적 RMSE, 일정 가정 아래 약 70% 범위 설명. CPI/단기금리(연준 직원 연방기금금리, 기타 예측자 3개월 국채금리, Q4 평균)는 PCE/근원PCE 또는 연말 적정 정책금리의 실제 오차가 아니다. 같은 목표연도라도 잔여기간·계절이 다르며 반폭 차이를 예측력 개선, 개인 기관 신뢰도, 주가 위험 확률로 간주하지 않는다.

## 그림 4.A~C 하단 (참가자 수)
불확실성 낮음/유사/높음 및 각 경제변수 위험 하방/균형/상방. 공식 PDF 벡터 막대 높이를 해당 정수 축의 2~20 눈금 간격으로 판독, 0명 막대 포함; 현재 막대/직전 윤곽선 각 분포 합계 18명, 12월 직전 판본과 9월 현재 판본 6개 전체 일치.
| 변수·그림 | 9월 불확실성 / 위험방향 | 12월 불확실성 / 위험방향 |
|---|---|---|
| GDP | [0/10/8 · 0/13/5](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20260916.pdf#page=10) | [1/9/8 · 0/13/5](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20261209.pdf#page=10) |
| 실업률 | [1/10/7 · 1/17/0](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20260916.pdf#page=11) | [1/10/7 · 1/16/1](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20261209.pdf#page=11) |
| PCE | [0/1/17 · 0/1/17](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20260916.pdf#page=12) | [1/1/16 · 1/0/17](https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20261209.pdf#page=12) |

[추출 스크립트](../../../scripts/extract-official-sep-risk-bars.py) `--check` 실제 보관 PDF 2개 일치 검증 및 [생성 수치](../../../src/analysis/phase2-sep-risk-assessment-data.mjs). 보수적 다음 UTC일 06:00 이후 사후 조회만 허용, 실제 최초 가용성·개인 판별·현 시점 확률·독립 성과·모델 사용 불가. [기관 성과 화면](../../../src/ui/phase2-sep-historical-error-ranges-panel.mjs)에서 날짜별 출처를 붙여 직접 표시; 26/26 관련 [합성 및 원문 셀 단위 시험](../../../tests/phase2-weo-unemployment-history.test.mjs) 로컬 통과, 신규 [브라우저 회귀](../../../tests/phase2-approved-revision-sep.browser.test.mjs) 후보 CI 대기. 실제 원문 추출 대조는 별개 근거이며 실기기·운영 시험 대체 아님.

21-14/22-11의 실제 기관 발표 신뢰도 자료와 불확실성 구분 진전. 기관별 자체 전망 성과, 독립 동일 표본 시장 예측 기여도, 9개 전체 검증 및 근원 PCE 실제 값은 미확보; P3 유지. 새 근거 없이 동일 항목 반복 보완 금지. 개발 완료 370/587, 핵심 57/73, 운영수용 0, 실사용 TEST 준비 미도달. 기존 보류(25-50, TEST 배포·main merge, 실제 이메일/문자/카카오, 미승인 수집, 결제·권한·자격증명, 모델 적용, OP-01~57, 1.5·2.5 별도 착수) 유지.
