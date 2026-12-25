# 23-171 · 기관 전망과 실제 BLS 동일 발표판 교차검증 · 2026-12-25 KST

기준 [8d33114](https://github.com/whsmac/investlab-test-pages/commit/8d33114955d2151085d5f6d4e2e1a6671f13269a), 직전 23-93 [UI Chromium 182/182·실패0·skip0](https://github.com/whsmac/investlab-test-pages/actions/runs/51727640823/job/159908949632), [Pilot 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51727642220). [23-171 번호별 원문](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-163-174-response.md#L561-L566) (blob f8c06333d0a0b255a2d5b13b2be7af5f9331c842): 기관 전망과 실제 경제지표 교차검증. 원문·기존 분류 보존.

**신규 근거:** 기존 [2026-12-15 BLS LNS14000000 보관 발표 검토 행](../bls-archive-vintage-review-20261215.json)의 연간 수정표 셀을 사용해 동일 다음 1월 발표판 월별 단순평균과 보관 월별 헤드라인 평균을 구분 계산. 12월은 같은 1월 발표의 당월 헤드라인이지 이후 수정값 아님. [SEP 전망](candidate-20261225-sep-unemployment-outcome.md), [WEO 전망](candidate-20261225-weo-unemployment-outcome.md)의 기존 선정 셀 및 날짜별 출처 참조. 별도 외부 자료 수집·1단계 재수집·재검증 없음.

| 목표기간·공식 실제 발표판 기준일 | 월별 헤드라인 단순평균 | 동일 발표판 단순평균 | 전망 비교 정밀도·수정 |
|---|---:|---:|---|
| SEP 2024 Q4, [2025-01-10](https://www.bls.gov/news.release/archives/empsit_01102025.htm) | 4.133…% | 4.133…% | 각 4.1%, 3개월 값 변경 0 |
| WEO 2024 연간, [2025-01-10](https://www.bls.gov/news.release/archives/empsit_01102025.htm) | 4.033…% | 4.033…% | 각 4.0%, 12개월 중 값 변경 2 |
| SEP 2025 Q4, [2026-01-09](https://www.bls.gov/news.release/archives/empsit_01092026.htm) | 미산출 | 미산출 | 10월 미발표, 11월 값 변경 1, 기간 평균·오차 보류 |

2024년 3월 [2024-04-05](https://www.bls.gov/news.release/archives/empsit_04052024.htm) 3.8%→[2025-01-10 수정표](https://www.bls.gov/news.release/archives/empsit_01102025.htm) 3.9%; 7월 [2024-08-02](https://www.bls.gov/news.release/archives/empsit_08022024.htm) 4.3%→같은 수정표 4.2%. 변화 상쇄는 평균 개선 근거 아님. 2025년 11월 [2025-12-16](https://www.bls.gov/news.release/archives/empsit_12162025.htm) 4.6%→[2026-01-09](https://www.bls.gov/news.release/archives/empsit_01092026.htm) 4.5%, 같은 발표의 12월 4.4%.

| 기관 전망 공식 발표일 | 2024 전망 % | 헤드라인 평균 대비 / 동일 발표판 대비 오차 %p |
|---|---:|---:|
| SEP [2023-12-13](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20231213.htm) | 4.1 | 0.0 / 0.0 |
| SEP [2024-03-20](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240320.htm) | 4.0 | -0.1 / -0.1 |
| SEP [2024-06-12](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240612.htm) | 4.0 | -0.1 / -0.1 |
| SEP [2024-09-18](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240918.htm) | 4.4 | +0.3 / +0.3 |
| WEO [2023-10-10](https://www.imf.org/-/media/files/publications/weo/2023/october/english/tableb.pdf#page=1) | 3.8 | -0.2 / -0.2 |
| WEO [2024-04-16](https://www.imf.org/-/media/files/publications/weo/2024/april/english/tableb.pdf#page=1) | 4.0 | 0.0 / 0.0 |
| WEO [2024-10-22](https://www.imf.org/-/media/files/publications/weo/2024/october/english/tableb.pdf#page=1) | 4.1 | +0.1 / +0.1 |

WEO [2025-10-14 과거치](https://www.imf.org/-/media/files/publications/weo/2025/october/english/tableb.pdf#page=1) 4.0%와 2024 동일 BLS 발표판 단순평균 표시 정밀도 일치. 계산 기준 2026-12-25 KST. 실제 기관별 과거 결과 비교이며 SEP Q4 및 WEO 연간 정의가 다르므로 합산하지 않음. 보수적 공개일 다음 UTC일 06:00 표출은 실측 최초 가용 시각 아님; 공식 최초 바이트 인증·엄격 PIT·독립 발행 전망 및 시장 기여도·모델 적용 아님. 기존 엄격한 기관 전망 비교 계약 변경 없음. 21-14/22-11도 별도 유지.

[분석](../../../src/analysis/phase2-bls-unemployment-vintage.mjs) 및 [화면](../../../src/ui/phase2-institution-bls-vintage-panel.mjs): 출처·발표일·값 변경 월 분리, 결측 집계 차단, 미래 발표판 차단, 전망 오차 표시. [관련 단위검증](../../../tests/phase2-weo-unemployment-history.test.mjs) 2026-12-25 로컬 17/17·실패0 (신규 4); [브라우저](../../../tests/phase2-approved-revision-sep.browser.test.mjs) 추가, 정확 SHA UI/Pilot 대기. 원문 좁은 사후 교차검증 독립 요구 23-171의 판정검토 후보; 엄격 PIT·독립 실증 범위와 정확 CI 결과 확인 전 승격 없음.

판정 370/587, 핵심 57/73, 운영수용 0, TEST 검토 기준 미충족. 25-50 반복 보완 금지 및 배포·병합·발송·권한/결제·무승인 수집·모델·OP 제외 유지. 1.5/2.5 설계 별도 묶음 유지. 이번 후보의 순증 판정 0(CI 대기), 직접 사용량 측정 불가.
