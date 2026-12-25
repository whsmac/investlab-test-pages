# 21-14·22-11 IMF WEO 연간 실업률의 실제 후속값 대조 · 2026-12-25 KST

기준 [설계 기록 전용 b1ebfc4](https://github.com/whsmac/investlab-test-pages/commit/b1ebfc4b2b3cfdadc2eca45036f000840473ecb2), 직전 [SEP 후보 83c8435](https://github.com/whsmac/investlab-test-pages/commit/83c843558c3dade1bb5b033769314fb4fae4676c). 1.5·2.5는 별도 묶음, 착수·현재 2단계 우선순위 변경 없음. [Hansuk 승인](hansuk-approval-20261225-revision-sep.md) 범위의 차순위 IMF WEO: 공식 표 B1 PDF 제1쪽의 미국 실업률 필요 셀만 출처 표기하여 대조. 원문 전체 재배포·대량 데이터 수집·신규 API·DB 변경 없음. 기존 1단계 자료 및 SEP/BLS 중복 수집 없음. IMF의 후속 과거 값과 BLS 월 헤드라인 단순 평균(별도 공식 연간 수치 아님)을 구분하여 표시. 정확 공개 서버 시각 미검증, 다음 UTC일 06:00 보수적 표시 경계. 사후 연구이며 당시에 작성한 자체 전망·독립 성과 표본으로 간주하지 않음.

| 공식 WEO 표 B1·발표일 (출처 IMF) | 연간 2024 전망 (%) | 연간 2025 전망 (%) | 2024년 후속 IMF 과거 값 대비 오차 (%p) |
|---|---|---|---|
| [2023-10-10](https://www.imf.org/-/media/files/publications/weo/2023/october/english/tableb.pdf#page=1) | 3.8 | 이 표에 없음 | -0.2 |
| [2024-04-16](https://www.imf.org/-/media/files/publications/weo/2024/april/english/tableb.pdf#page=1) | 4.0 | 4.2 | 0.0 |
| [2024-10-22](https://www.imf.org/-/media/files/publications/weo/2024/october/english/tableb.pdf#page=1) | 4.1 | 4.4 | +0.1 |
| [2025-10-14 후속 판본](https://www.imf.org/-/media/files/publications/weo/2025/october/english/tableb.pdf#page=1) | 4.0 (과거 값, 전망 아님) | 4.2 | 평가 대상 아님 |

기존 [BLS 아카이브 행 2026-12-15 대조](../bls-archive-vintage-review-20261215.json)의 2024-01~12 공개 월별 헤드라인 12개(각 archiveUrl·embargoDate 연결)로 계산한 단순 평균 4.033…%, 표시 정밀도 4.0%와 IMF 후속치 일치. 2025-10 미발표 및 동일 정의의 후속 결과 미확인, 2025 연간 오차 보류. WEO 연간과 SEP Q4 평균은 기간 정의가 달라 같은 집단의 오차 순위나 모형 성과로 합치지 않음. [공식 WEO 2023 발행일](https://www.imf.org/en/publications/weo/issues/2023/10/10/world-economic-outlook-october-2023), [2025 발행일](https://www.imf.org/en/Publications/WEO/Issues/2025/10/14/world-economic-outlook-october-2025), 2024 발행일 각 원문 표시. 조회/계산 2026-12-25 KST.

[정형 출처 셀·시점·계산](../../../src/analysis/phase2-weo-unemployment-history.mjs) → [성과/수집 화면](../../../src/ui/phase2-institution-official-sep-panel.mjs); 기존 BLS 12행 값·출처·발표일 일치, 예측/과거값, 기간·결측·미도래 구분. [신규](../../../tests/phase2-weo-unemployment-history.test.mjs)·[SEP](../../../tests/phase2-sep-unemployment-history.test.mjs)·[승인 회귀](../../../tests/phase2-approved-revision-sep.test.mjs) 16/16 로컬 통과, 실패0, 기준 2026-12-25 KST. 신규 후보 브라우저·Pilot·D5 검사 별도.

직전 SEP 후보 정확 [83c8435](https://github.com/whsmac/investlab-test-pages/commit/83c843558c3dade1bb5b033769314fb4fae4676c) [Chromium 179/179 실패0 skip0, SEP 브라우저 107 통과](https://github.com/whsmac/investlab-test-pages/actions/runs/51711004358/job/159854916568), [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51711004331)·[D5](https://github.com/whsmac/investlab-test-pages/actions/runs/51711004275) 성공, 기준 2026-12-25 KST.

판정 370/587·핵심 57/73·운영수용 0 [직전 판정](decision-20261225-sep-event-followup.md) 유지. 실제 서로 다른 두 기관의 과거 성과 대조 경로 확보하였으나 동일 기간의 비교 집단·시장예측 기여도·자체 고정 발행본·나머지 9개 검증 새 근거 전 보류. 27-29 기존 완료는 유지, 21-14/22-11 P3. TEST 배포·main·이메일·모델 적용 등 기존 보류 전부 유지. 1.5·2.5 착수 없음.
