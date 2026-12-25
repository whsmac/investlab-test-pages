# 23-182 동일 지문 요청 재사용 대조 · 2026-12-25 KST

기준 [98ff18a](https://github.com/whsmac/investlab-test-pages/commit/98ff18a95393b914e779a75d92d7c8853ae2f368). 직전 개인 가설 후보의 정확 [UI Chromium 179/179, 실패0·skip0 (수집 화면 포함)](https://github.com/whsmac/investlab-test-pages/actions/runs/51714128442/job/159864982512), [Pilot 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51714128338), [D5 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51714128362), 2026-12-25 KST.

[기존 수동 등록 차단](candidate-20261225-retained-report-duplicate-gate.md)과 달리 수집 상태 JSON 직접 가져오기에서 다른 요청에 같은 파일 선언 SHA-256을 입력해도 별개의 검토 완료 요청으로 집계되고 파일 단위 식별이 없던 경계를 재현. [수집 계약](../../../src/analysis/phase2-institution-collection.mjs)에 기준시점 현재 보존 요청의 정확 지문(대소문자·sha256: 접두 정규화) 단위 분리; 지문 없는 버전명·URL만으로 동일 판본 판단 금지. 검토 완료 선언 우선·확보시각·ID로 대표 요청을 선택하되 원본 포맷/요청 이력/권리/검토 상태를 바꾸지 않음. [화면](../../../src/ui/phase2-institution-collection-panel.mjs)은 검토 완료 요청 수와 서로 다른 선언 지문 수, 중복 추가 요청, 지문 미확인, 검토 완료 선언 지문을 분리하고 기존 요청 참조를 표시. 동일 지문이어도 자동 출처 검증이나 실제 독립 평가를 하지 않음.

| 결과 | 출처·기준일 |
|---|---|
| 기존 실제 보존 지문을 사용하는 격리 입력에서 중복 요청·판본 차이·불명 버전·반려·미래 입력 경계 재현, 수정 후 신규 2/2 통과. 실제 수집 또는 다기관 평가 실증 아님. | [기존 보존 메타데이터](hansuk-27-24-complete-20261225.md), [수집 격리 테스트](../../../tests/phase2-institution-collection.test.mjs), 2026-12-25 KST |
| 수집·개인 가설·외부 자료 연결·이벤트 수동 요청 단위 회귀 44/44 통과·실패0, 브라우저 신규 동의 소거/동일 지문 안내 검사 구문 통과; 실행은 정확 후보 GitHub CI 대기. | [수집](../../../tests/phase2-institution-collection.test.mjs), [개인 가설](../../../tests/phase2-private-institution-hypotheses.test.mjs), [외부 연결](../../../tests/phase2-external-acquisition.test.mjs), [이벤트](../../../tests/phase2-event-manual-report.test.mjs), [브라우저](../../../tests/phase2-institution-collection-privacy.browser.test.mjs), 2026-12-25 KST |

23-182 전체 판정은 유지: 기존 요청 간 선언 지문 재사용 안내와 중복 별개 근거 집계 차단만 입증; 실제 자동수집·외부 평가·모델 반영 차단/원문 인증은 미입증. 새 근거가 있을 때만 재개. [판정 370/587·핵심 57/73·운영수용0](decision-20261225-sep-event-followup.md) 유지. TEST 검토 게이트 미충족, TEST 배포·main 병합·실제 이메일·모델 적용·OP 및 기타 보류 유지. 외부 수집·새 라이브러리·1단계 자료 재검증 없음.
