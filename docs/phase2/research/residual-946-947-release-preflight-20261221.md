# 946–947차 M2·CFTC 저장 전 판별 계약
945차 e035dd5 기준. 2026-12-21. 기존 활성 일정과 사용자 승인·출처 제한 유지.

## 실행 경계
공식 발표와 이용 조건을 다시 확인한 후 소유자 제한을 통과한 해당 계열 전체 발표 이력만 사용한다. src/analysis/phase2-release-preflight.mjs의 reviewIncomingRelease({history,candidate,ownerId,changeBlock})는 쓰기 없는 내용 판별 함수다. 기존 작업의 실행 지시와 일정은 변경하지 않았다. 실행 환경에서 동일 검증을 적용할 때까지 직접 자동 호출을 가정하지 않는다.
- 연준 Board 직접 H.6 Table 1의 계절조정 M2 월별 17행. 기존 board_h6_releases_202312_202611 문서와 후속 발표본 이력을 사용한다. 후보는 별도 board_h6_releases_ 접두사 키, 동일 형식에 releases 한 건. 기존 발표일의 값과 월 순서, 다음 월 연속성 비교. 공표일을 분·초 단위로 승격하지 않는다.
- TFF Futures Only는 기존 tff_release_ 문서와 동일 형식. 원문 Changes from 날짜(from), 기준일(to), ES·NQ 각각 [전체 미결제약정, 자산운용사 롱, 숏, 스프레딩] 부호 있는 증감을 changeBlock으로 전달한다. 전회와 이번 원문을 각각 검증한다. 차분으로 원문을 대신 생성하지 않는다.
- duplicate는 저장 생략. key-conflict, correction-review, prior-version-review, backfill-review, period-review, prior-report-review 및 입력 오류는 자동 반영하지 않는다. 명시적 정정은 원문 버전을 확인한 뒤 별도 키로 처리한다. new-content는 내용 신규성만 나타낸다. 소유자·권리·실제 발표·저장 직전 중복 확인·불변 키·쓰기 후 재조회 검증은 별도로 유지한다.

## 검증
연준 직접 발표 36회 재입력 중복 36, 순차 신규 35, TFF 신규 및 중복 각 1, 합계 73/73. 초기 정정 시험에서 발표월을 미래로 바꾼 입력을 거부해 동일 관측월의 값만 변경하도록 시험자료 수정. node --test tests/phase2-{m2-archive,tff-review,private-source-snapshot,extract-reconciliation}.test.mjs 34/34 통과. 실시간 다음 공표 실행은 미검증. 신규 DB 쓰기·실제 발송·배포·모델·권한 변경 없음.
587건 보존, 개발 완료 169, 운영수용 0. P2 0 P3 226 P4 112 P5 80 유지. 다음 공식 발표 시 저장 전 검증 및 실제 공표시각 증거 대조. Muse 분담은 합성 자료 정정·재입력·순서·이전 보고서 누락 검증.
