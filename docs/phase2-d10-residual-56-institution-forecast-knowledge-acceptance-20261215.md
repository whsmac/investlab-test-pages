# D10 잔여 56 — 기관 전망·수집, 예측성과, 공동연구 인수 점검 (2026-12-15 KST)

## 선행 통합
52차 기준 34425cf: UI 49343648688 및 Pilot 49343648981 성공(브라우저 포함). 53·54·55 정확한 후보 커밋 113403e / d89866f / e15ccfa를 각각 checkout한 별도 CI 49346623518 성공(72/74/76개 단위·요구사항 테스트, 각 실패 0). 비강제 Fast-forward 통합 HEAD e15ccfa 확인. 전체 통합 회귀 CI 49346807051 / 49346807110 진행 중인 시점에 본 후보 작성. 파동 연구 CI 49346807034 성공. 통합 회귀 성공 전 본 후보 적용 금지.
55차 후보의 실제 변경은 ALFRED 수동 빈티지 가져오기이며, 기관 관련 인수 완료로 해석하지 않음.

## 확인 범위 및 기존 증거
21(15), 24(32), 25(94), 26(15), 27(33): 총 189개 추적행이 모두 부분 구현. 189개 개별 완료 인수 아님. 위 52차 UI run의 실제 성공 단계 및 테스트 소스 확인. 53~55 후보는 ALFRED 파일/빈티지 테스트 및 자료 문서·추적표만 변경.
- 기관 자료수집: tests/phase2-institution-collection.test.mjs, tests/phase2-institution-registry.test.mjs. 등록 23+4 후보를 독립 기관 수로 오인하지 않음. Bloomberg 4개 범주 권한 기본 차단, 중요 실패 재시도, 수동/자동 중복 종료, 버전 대조, 유료 승인 및 출처 권한 차단.
- 기관 전망: tests/phase2-institution-target-timeline.test.mjs, tests/phase2-institution-group-summary.test.mjs, tests/phase2-institution-model-comparison.test.mjs, tests/phase2-institution-revision.test.mjs. 목표일/발표일, 그룹 중복·비교 범위·미확보, 미래 발표 제외, 실제 평가쌍 0 및 순위 금지.
- 예측성과: tests/phase2-forecast-view.test.mjs, tests/forecast-cohort-review.test.mjs, tests/forecast-knowledge-case.test.mjs. 목표점, 비교 가능한 동일 표본, 미확보·늦은 기록 제외, 사례 원본 보존 및 비공개 초안.
- 공동연구: tests/shared-research-transport.test.mjs, tests/shared-knowledge-lookup.test.mjs, tests/knowledge-backup.test.mjs. 명시적 동의, 허용 필드, 사용자 세션, 중복·미래 자료, 비공개 차단, 원본 복원.
- 브리핑/알림: tests/knowledge-briefing.test.mjs, tests/common-alert-review.test.mjs, tests/shared-weekly-delivery-review.test.mjs, tests/shared-report-archive-local.test.mjs, tests/phase2-menu-integration.test.mjs. KST 기간, 발송 금지, 팝업 1회, 원본/개정판, 메뉴 7개 및 레거시 경로.

## 신규 교차 검증 후보
tests/forecast-knowledge-case.test.mjs에 동일 합성 예측·관측치를 기관 비교와 개인 연구 사례로 검증하는 2개 테스트 추가. 동일 오차와 방향, 실제 평가쌍 0, 모델 반영 금지, 계좌/보유/현금 미전송, 명시적 동의 후 비공개 초안, 중복 차단, 미관측 및 미래 외부 전망 배제. 본 후보 작성 시 신규 테스트 결과 미확정(별도 CI 필요).

## 요구사항 및 미완료
추적표 587개 고유 ID 유지, 부분 구현 534 / 미확인 52 / 대체됨 1 / 최종 완료 0. 선택 26개 행에 기존 CI 증거·한계만 추가. 실제 자동 자료 수집·원본/권한·정기 처리·실제 전망 성과·기관 비교 실측·공동 서버/기기 실사용·실제 주간 이메일은 미검증. 실제 자료 없는 합성 결과를 실제 성과로 표시하지 않음. DB, 이메일, TEST 배포, 운영 Supabase 변경 모두 0; OP 자료관리 후속 과제 유지.
