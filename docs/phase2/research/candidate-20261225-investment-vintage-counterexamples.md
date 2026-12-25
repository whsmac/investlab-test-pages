# 23-160 · IMF WEO 미국 투자·정부소비와 다음 해 성장의 실제 수정판본 연구 · 2026-12-25 KST

기준 [e85a6f6](https://github.com/whsmac/investlab-test-pages/commit/e85a6f633fa5091805f383640e19a8d2fe3990dd), 직전 27-24 정확 [UI Chromium 179/179 실패0 skip0](https://github.com/whsmac/investlab-test-pages/actions/runs/51718470118/job/159879117381), [Pilot 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51718470124), [D5 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51718470169), 2026-12-25 KST.

[5개 개인 기관 원문 검토 및 자체 검증 계획](candidate-20261225-private-institution-hypotheses.md)에서 실증0이던 투자·정부소비·성장 변화의 기술적 반례 조건을 별도 공식 수치로 처음 대조. 27-29 승인 IMF WEO의 표 A1·A3 미국 연간 과거 값 선택 셀만 사용(대량 자동 다운로드·원문 공개·저작물 복제 없음). 제3자 개인 보고서의 원문이나 개별 가설 내용은 공개 기록에 포함하지 않음. 1단계 주가 등 자료 재수집/재검증 없음. 21-14·22-11의 별도 Q4/Q4 전망성과와 혼합하지 않음.

단위: 연간 실질 변화율 %, (GDP / 고정자본형성 / 정부소비), 표 표시 정밀도 0.1%. 초기와 후속은 **선택 WEO 판본의 과거 값**이며 원통계 최초 발표값은 아님. 아래 수치의 출처는 각 판본의 PDF 표 A1(GDP) 및 A3(구성), 발표기준일·링크를 함께 표시.

| 대상연도 | 초기 선택판본 날짜·값·출처 | 후속 동일연도 수정값 및 다음 해 값·날짜·출처 |
|---|---|---|
| 2022 → 2023 | 2023-10-10: 2.1 / -0.5 / -0.2 ([A1](https://www.imf.org/-/media/files/publications/weo/2023/october/english/tablea.pdf#page=1), [A3](https://www.imf.org/-/media/files/publications/weo/2023/october/english/tablea.pdf#page=3)) | 2024-04-16: 2022년 1.9 / 0.9 / -0.9; 2023년 2.5 / 2.0 / 2.7 ([A1](https://www.imf.org/-/media/files/publications/weo/2024/april/english/tablea.pdf#page=1), [A3](https://www.imf.org/-/media/files/publications/weo/2024/april/english/tablea.pdf#page=3)) |
| 2023 → 2024 | 2024-04-16: 2.5 / 2.0 / 2.7 ([A1](https://www.imf.org/-/media/files/publications/weo/2024/april/english/tablea.pdf#page=1), [A3](https://www.imf.org/-/media/files/publications/weo/2024/april/english/tablea.pdf#page=3)) | 2025-04-22: 2023년 2.9 / 3.2 / 2.9; 2024년 2.8 / 4.3 / 2.5 ([A1](https://www.imf.org/-/media/files/publications/weo/2025/april/english/tablea.pdf#page=1), [A3](https://www.imf.org/-/media/files/publications/weo/2025/april/english/tablea.pdf#page=3)) |
| 2024 → 2025 | 2025-04-22: 2.8 / 4.3 / 2.5 ([A1](https://www.imf.org/-/media/files/publications/weo/2025/april/english/tablea.pdf#page=1), [A3](https://www.imf.org/-/media/files/publications/weo/2025/april/english/tablea.pdf#page=3)) | 2026-10-13: 2024년 3.0 / 4.0 / 4.2; 2025년 2.3 / 3.5 / 1.3 ([A1](https://www.imf.org/-/media/files/publications/weo/2026/october/english/tablea.pdf#page=2), [A3](https://www.imf.org/-/media/files/publications/weo/2026/october/english/tablea.pdf#page=4)) |

기술적 대조(후속 다음해 GDP − 초기 기준해 GDP, 후속 같은 판본 내 다음해 − 기준해 GDP, %p):
- 2022 → 2023: +0.4 / +0.6. 초기 투자 감소(-0.5)가 후속 증가(+0.9)로 바뀌므로 초기 투자 방향만으로 판단 불가.
- 2023 → 2024: +0.3 / -0.1. 기준해 GDP 수정으로 성장 변화 방향까지 뒤바뀜.
- 2024 → 2025: -0.5 / -0.7. 두 판본 모두 기준해 투자·정부소비 증가였는데 다음해 성장률 둔화: 단순한 지출 증가→성장 가속 규칙의 기술적 반례. 경기침체나 인과관계를 뜻하지 않음.

모든 변화 수치는 위 동일 연도·날짜의 표 A1·A3 값에서 직접 계산([계약](../../../src/analysis/phase2-weo-investment-vintage-study.mjs), 2026-12-25 KST). 2023-04·2026-04 판본 선택 셀 확보 실패; 미확보값 대체/반복 시도 없음. 초기 선택 판본의 날짜가 이미 다음해에 있고 판본 간격도 일정하지 않음. 보수적 조회경계는 발표일 다음 UTC일 06:00(실측 가용시각 아님). 후속 공개경계 전에는 수정값·결과·비교값·반례 결론 미표시. 인접 연도·단일국가 표본은 독립 성과가 아니며 금리·에너지 효과 분리, 인과, 자산 가격 효과, 모형 적용, 기관별 구체 독립 가설 실증은 별도.

[기관 성과 탭](../../../src/ui/phase2-weo-investment-vintage-panel.mjs)에 과거 연간 연구·판본·비교 공식·출처·제한 표시. 관련 단위 [WEO 및 비교](../../../tests/phase2-weo-unemployment-history.test.mjs) [SEP](../../../tests/phase2-sep-unemployment-history.test.mjs) [개정·승인 경계](../../../tests/phase2-approved-revision-sep.test.mjs) 로컬 21/21 통과·실패0, 신규 [브라우저](../../../tests/phase2-approved-revision-sep.browser.test.mjs) 경계 검사 구문 확인·정확 후보 자동검사 대기. 2026-12-25 KST.

23-160 실제 과거 사례를 0→3으로 진전했으나 요구 전체 기관별 구체 가설 검증·독립 검증·정확 가용시각 미충족이므로 P3 유지. 동일 증거 반복 보완 금지. [판정 370/587·핵심57/73·운영수용0](decision-20261225-sep-event-followup.md), TEST 검토 미충족 및 기존 배포·main·이메일·미승인 수집·권한·모델 적용·OP 보류 유지.
