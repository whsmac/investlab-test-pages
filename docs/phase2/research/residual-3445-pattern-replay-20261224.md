# 3445차 유사패턴 중간 관측일 복원과 전후 비교

2026-12-24 KST · [3430차 인계](residual-3430-followup-calendars-20261224.md) 후속

## 20-5 최초 유사사례 추적

[3431~3435차](https://github.com/whsmac/investlab-test-pages/commit/7567f37569badb8afaa17d9738230a71d4c06059) 유사패턴 추적에서 ‘저장한 기록 사이의 빠진 관측일만 채우기’를 선택하면 현재 파일 내 최초~마지막 기록 사이의 누락 날짜와 잔여 한도를 보여 준다. 파일에 없는 거래일을 추정하지 않는다. 마지막 기록 뒤의 날짜는 기본 일괄 기록으로만 추가한다. 30건 초과, 기존 기록 재현 불일치, 조건 변경, 취소 시 일부 결과도 반영하지 않는다.

[3436~3440차](https://github.com/whsmac/investlab-test-pages/commit/727f061603c274297f410208bb829fb4b55c975d) 개인 이력 V3에 일괄 계산과 중간 복원을 날짜별로 남긴다. 최초 사례 표와 재검색 표, 사례별 이력에서 구분한다. V1·V2 읽기를 유지하며 계산 방식이 없는 과거 기록을 실시간 기록으로 간주하지 않는다. 재계산 이력이 없는 파일은 종전 형식으로 저장한다. V3 파일은 이전 버전의 화면에서 열 수 없다.

[3441~3444차](https://github.com/whsmac/investlab-test-pages/commit/5dd33455bb85bb984e7f77919da969dd50cedff9) 최초 사례 전체의 비교 기간을 선택하면 중간 복원으로 표시된 날짜를 제외한 경로와 포함한 경로를 대조한다. 두 경로에 공통인 사례별 방향 전환과 거리 한도 통과 횟수를 비교한다. 시작일 또는 종료일 자체가 중간 복원일이면 같은 기간을 구성할 수 없어 비교를 보류한다. 기존 거리 누락과 복원일에 처음 확인된 거리 누락은 구분한다.

## 검사

합성 자료로 복원 취소, 이후 분석일 제외, 기존 거리·순위 보존, 잘못된 이력 차단, 같은 양 끝 거리 사이의 방향 반전과 한도 통과를 검사했다. 최종 로컬 유사패턴 재계산·추적·성과·기간 검사 85건과 원장·요구사항·통합 검사 65건 통과. 로컬 Chromium 실행 파일 부재로 화면은 GitHub 격리 환경에서 검사했다.

- 3435차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51552607019) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51552607010) · [파동 연구 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51552607095)
- 3440차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51553011854) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51553011808)
- 3444차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51553303763) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51553303771)

세 버전 모두 GitHub 화면 148건, Pilot 단위 114건과 화면 3건 통과. 해당 검사 실패·건너뜀 0건.

## 판정과 인계

20-5는 실제 최초 가용 시각과 서버 정기 추적 미확인으로 P4 유지. 기존 구현·검사 연결은 유지하고 작업 목록에 반영했다. 587건 보존. P0 357 · P3 74 · P4 76 · P5 80. 잠정 핵심 56/73, 운영수용 0. 다음 핵심 시험표 초안 73건·중복 제외 102개 파일에 20-5 관련 4개 파일 포함. 공식 핵심 시험은 2866차 후보 부분 확인이며 예비 결과를 이월하지 않는다. 실데이터 읽기 전용 검증 미완료. 실사용 테스트·TEST 검토 기준 미충족.

[1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md)을 유지한다. 수집 중인 항목·기간·필드까지 기존 경로를 재사용한다. 1단계 추가 검증·중복 수집, 외부 수집, DB 변경 없음. TEST 배포·main 병합·실제 이메일·모델 적용·OP-01~57·23-183·184·217 등 보류 유지.
