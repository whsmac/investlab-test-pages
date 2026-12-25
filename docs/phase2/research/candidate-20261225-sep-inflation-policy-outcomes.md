# 21-14·22-11 · SEP 물가·적정 정책금리와 GDP 동일 발표/목표 대조 · 2026-12-25 KST

기준 [b576ad7](https://github.com/whsmac/investlab-test-pages/commit/b576ad7b00fc2bda49ed6503b0519be92e4a8c0b). 직전 23-160 실제 투자 연구 정확 [3f4f835](https://github.com/whsmac/investlab-test-pages/commit/3f4f835af8c366199847e1b99fb1e72573a62995)의 [UI Chromium 179/179 실패0 skip0](https://github.com/whsmac/investlab-test-pages/actions/runs/51719973594/job/159884028509), [Pilot 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51719973540), 2026-12-25 KST. 1.5·2.5 설계 갱신은 기록만, 발송 및 실제 새 구현 미착수.

27-29 승인 연준 SEP 공개 공식 접근 가능판 **선택 표 1·그림 4.C·5 셀**만 추가 확인. [기존 GDP 동일 목표기간 연구](candidate-20261225-institution-gdp-matched.md)의 연준 선택 발표와 동일 연도·발표일로 연결. 기존 GDP·실업률·WEO 연구 수치 재수집/재검증 없음. 새 근거: 물가 PCE 및 적정 정책금리(서로 다른 정의)의 사후 실제값 연결. 전체 원문 재읽기·저장/무단 수집·모델 적용 없음.

단위 %·공표표의 0.1% 표시 정밀도. GDP·PCE·근원 PCE는 전년 Q4 대비 Q4; 적정 정책금리는 연말 참가자별 적정 목표 수준/목표범위 중간값 판단의 중앙값. 다음 표의 2024/2025 값은 각각 (GDP, PCE 중앙값 [중앙경향; 전체 범위], 근원 PCE 중앙값, 적정 정책금리 중앙값). GDP는 기존 연결값 그대로.

| 발표 기준일 및 공식 표 1 | 2024 | 2025 |
|---|---|---|
| [2023-12-13](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20231213.htm) | 1.4, 2.4 [2.2–2.5; 2.1–2.7], 2.4, 4.6 | 1.8, 2.1 [2.0–2.2; 2.0–2.5], 2.2, 3.6 |
| [2024-03-20](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240320.htm) | 2.1, 2.4 [2.3–2.7; 2.2–2.9], 2.6, 4.6 | 2.0, 2.2 [2.1–2.2; 2.0–2.5], 2.2, 3.9 |
| [2024-06-12](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240612.htm) | 2.1, 2.6 [2.5–2.9; 2.5–3.0], 2.8, 5.1 | 2.0, 2.3 [2.2–2.4; 2.2–2.5], 2.3, 4.1 |
| [2024-09-18](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240918.htm) | 2.0, 2.3 [2.2–2.4; 2.1–2.7], 2.6, 4.4 | 2.0, 2.1 [2.1–2.2; 2.1–2.4], 2.2, 3.4 |
| [2025-03-19](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20250319.htm) | 해당 없음 | 1.7, 2.7 [2.6–2.9; 2.5–3.4], 2.8, 3.9 |
| [2025-09-17](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20250917.htm) | 해당 없음 | 1.6, 3.0 [2.9–3.0; 2.5–3.2], 3.1, 3.6 |

| 실제 결과 판본 기준일 및 공식 출처(그림 4.A, 4.C, 5) | 2024 GDP / PCE / 연말 금리 % | 2025 GDP / PCE / 연말 금리 % |
|---|---|---|
| [2025-12-10](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20251210.htm) | 2.4 / 2.6 / 4.4 | 미제공 |
| [2026-09-16](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20260916.htm) | 2.4 / 2.6 / 4.4 | 2.0 / 2.8 / 3.6 |

결과: 6개 선택 발표·10개 발표/목표 조합, 실제 대조 가능 목표연도 2개. 표시정밀도에 한정하여 초기→마지막 선택 발표 절대오차 변화는 2024 GDP -0.6%p, PCE +0.1%p; 2025 GDP +0.2%p, PCE -0.5%p. 즉 한 지표 수정이 다른 지표의 개선을 보장하지 않음. 2024년 9월 PCE 2.3%와 2025년 9월 3.0%는 실제값(각 2.6%, 2.8%)이 중앙경향 밖·전체범위 안. 모든 파생값은 위 날짜별 표 및 결과 판본에서 계산([계약](../../../src/analysis/phase2-sep-inflation-policy-history.mjs), 2026-12-25 KST).

연준 그림 5는 실제 연말 목표범위 중간값 및 참가자 적정 정책 판단의 차이를 나타내므로 금리는 예측오차/정확도로 합산하지 않음. PCE에 CPI 또는 연평균 물가를 대입하지 않음. 근원 PCE는 전망만 명시하며 실제값·오차 미확보. 다음 UTC일 06:00 조회 이후에만 해당 발표 및 실제 후속 판본/오차/포함범위/수정 전후 결과 표시(실측 최초 가용시각 아님). 전체 발표 전수·실제 원통계 최초 발표값이 아님. 동일 목표 반복은 독립 표본이 아니고 인과·INVESTLAB 자체 예측 및 기관별 독립 기여도·전체 9항목 검증은 미완료.

[기관 성과 화면](../../../src/ui/phase2-sep-inflation-policy-panel.mjs)에 실제 결과와 선택별 출처, 선택 첫/마지막 발표 수정 대조, 근원 PCE 결과 보류 및 금리 차이 명시. 관련 [WEO·SEP 단위](../../../tests/phase2-weo-unemployment-history.test.mjs) 포함 23/23 로컬 통과 실패0(2026-12-25 KST). [브라우저](../../../tests/phase2-approved-revision-sep.browser.test.mjs) 시점·표시·지표분리 검사 추가 및 구문 확인. 로컬 실행 환경 Playwright ESM 미해결/Chromium 실행파일 부재로 실행 실패(기능 회귀 판정 아님); 정확 후보 GitHub 격리 UI 실행 대기.

21-14·22-11은 실제 GDP/물가/정책금리 검증 진전, 독립 다기관·자체예측·9항목 전체 조건은 미충족 P3 유지. [판정 370/587·핵심57/73·운영수용0](decision-20261225-sep-event-followup.md), TEST 검토 미충족. 기존 보류(배포·main·실제 이메일/카카오톡/문자·미승인 수집·결제/권한·모델·OP) 전부 유지. 새 증거 없이 동일 항목 반복 보완 금지.
