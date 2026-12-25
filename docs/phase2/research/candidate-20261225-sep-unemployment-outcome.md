# 21-14·22-11 실제 과거 전망·관측 대조 후보 · 2026-12-25 KST

기준 [77d41c1](https://github.com/whsmac/investlab-test-pages/commit/77d41c11212842cbc85c3d284ec6f3f8f07a8794). [Hansuk SEP 승인](hansuk-approval-20261225-revision-sep.md), [요구사항 원문](../requirements-traceability.csv). 실제 결과가 없던 2026~29 전망과 별개로 과거 동일 목표기간일 2024 Q4 실업률을 대조. 승인된 SEP 중 기존 2023-12·2024-06 자료는 금리 전망만 보존됐으므로 실업률 표 1의 필요한 셀만 보완; 2024-03·09 표 1 동일 셀 확인. 1단계 데이터 신규/중복 수집 없음. BLS는 [기존 2026-12-15 아카이브 대조](../bls-archive-vintage-review-20261215.json)의 발표치만 재사용. 새 BLS 요청, 원문 전체 복제, 외부 API/라이브러리 추가, DB 변경 없음. 발표일 다음 UTC일 06:00은 보수적 표시 경계일 뿐 실측 최초 가용 시각 아님. 현재 시점의 사후 연구이며 당시 고정 자체 예측·사전등록·독립 표본으로 주장하지 않음.

| SEP 공식 발표일·선택 표 1 | 2024 Q4 중앙값·중앙경향·범위 (%) | 2025 Q4 중앙값·중앙경향·범위 (%) | 2024 Q4 오차 (전망−실제 %p) |
|---|---|---|---|
| [2023-12-13](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20231213.htm) | 4.1 · 4.0~4.2 · 3.9~4.5 | 4.1 · 4.0~4.2 · 3.8~4.7 | 0.0 |
| [2024-03-20](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240320.htm) | 4.0 · 3.9~4.1 · 3.8~4.5 | 4.1 · 3.9~4.2 · 3.7~4.3 | −0.1 |
| [2024-06-12](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240612.htm) | 4.0 · 4.0~4.1 · 3.8~4.4 | 4.2 · 3.9~4.2 · 3.8~4.3 | −0.1 |
| [2024-09-18](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240918.htm) | 4.4 · 4.3~4.4 · 4.2~4.5 | 4.4 · 4.2~4.5 · 4.2~4.7 | +0.3 |

오차 기준: 기존 BLS LNS14000000 공개 헤드라인 [2024-10 4.1% (2024-11-01)](https://www.bls.gov/news.release/archives/empsit_11012024.htm), [2024-11 4.2% (2024-12-06)](https://www.bls.gov/news.release/archives/empsit_12062024.htm), [2024-12 4.1% (2025-01-10)](https://www.bls.gov/news.release/archives/empsit_01102025.htm)의 산술 평균 4.133…%를 전망 단위 0.1%p에 맞춰 4.1%로 비교. 3·6월 중앙경향 상한에서 반올림 민감성을 표시하며 9월 전망은 중앙경향·범위를 모두 벗어남(반대 증거 포함). 2025-10 공식 미발표, [11월 4.6% (2025-12-16)](https://www.bls.gov/news.release/archives/empsit_12162025.htm), [12월 4.4% (2026-01-09)](https://www.bls.gov/news.release/archives/empsit_01092026.htm), 11월 당시 발표치와 연간 수정치 구분. 2025년 Q4 평균이나 오차를 2개 월로 대체하지 않음. 위 공식 표와 기존 보관 근거 기준일 각 링크 일자, 새 비교 수행 2026-12-25 KST.

[정형 선택 셀·시점/정밀도 계산](../../../src/analysis/phase2-sep-unemployment-history.mjs) → [기관 성과 화면](../../../src/ui/phase2-institution-official-sep-panel.mjs). 기존 BLS 행의 실제 출처·수치와 정형 입력 일치, 실제 오차·범위·정밀도·누락/미도래 분리 및 미래자료 차단 검사 포함 관련 단위 13/13 (실패 0), [신규 테스트](../../../tests/phase2-sep-unemployment-history.test.mjs)·[기존 SEP 회귀](../../../tests/phase2-approved-revision-sep.test.mjs), 2026-12-25 KST. 새 정확 SHA 브라우저·Pilot 회귀 확인 필요.

직전 23-182 [후보 기록](candidate-20261225-retained-report-duplicate-gate.md) 정확 [77d41c1](https://github.com/whsmac/investlab-test-pages/commit/77d41c11212842cbc85c3d284ec6f3f8f07a8794) [Chromium 179/179 실패0 skip0, 수정된 collection test 135 통과](https://github.com/whsmac/investlab-test-pages/actions/runs/51709520968/job/159850095916), [Pilot 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51709520937), [D5 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51709521011), 2026-12-25 KST. 실제 자동수집·다른 요청 재사용 연결·평가/모델 중복 적용 검증은 잔여. P4 유지.

판정 변경 없음: [370/587, 핵심 57/73, 운영수용 0](decision-20261225-sep-event-followup.md). 실제 동일 목표연도 한 개, 같은 기관 여러 판본을 독립 기관/독립 목표 표본으로 집계하지 않음. 21-14 실제 다기관·시장예측 기여도, 22-11 당시 자체 발행·실측 GDP/물가·목표지수·충격 등의 나머지 검증은 새 증거 전 보류. 승인 범위에서 새 과거 실자료 연결만 전진; 모델 적용·TEST·main·권한·이메일·OP 보류 유지.
