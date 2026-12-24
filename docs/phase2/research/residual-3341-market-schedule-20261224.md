# 3341차 공통 알림 화면의 시장 사건과 예정 일정 대조

2026-12-24 KST · [3318차 인계](residual-3318-pattern-tracking-20261224.md) 후속

## 25-50 중요 시장 이벤트

[3319~3323차](https://github.com/whsmac/investlab-test-pages/commit/01e38046fd6ceb5e3c6c62516336d230048dab1c) 일정 조회와 시장 후보 조회 중 이른 시각을 기록 마감으로 삼는다. 그때까지 기록된 각 일정의 최신 버전에 대해 일치, 취소, 예정 시각 미상, 시각 미경과, 동시·사후 기록, 표시 후보와의 날짜 불일치를 구분한다. 한국 예정일과 뉴욕 환산일을 표시한다. 날짜만 있으면 뉴욕 날짜를 추정하지 않는다. 여러 시장 후보에 연결돼도 일정은 한 건이다.

[3324~3328차](https://github.com/whsmac/investlab-test-pages/commit/ae9c0a9b02bb21658320ddd3a534b17935e043eb) 시장 후보 30건 이후도 처음 조회한 시각과 확인일 범위를 유지해 탐색한다. 페이지를 바꾸면 이전 대조와 공동 연구자료 선정 결과를 지운다. 일정 대조와 관련 자료 선택은 현재 페이지에 한정된다. 다른 페이지에 일치하는 사건이 있어도 현재 페이지에서는 불일치로 표시될 수 있다. 110건 합성 자료에서 100건 이후의 후보를 같은 페이지의 연구자료 조회에 연결했다.

[3329~3332차](https://github.com/whsmac/investlab-test-pages/commit/3fefa2b2e52ab62d9ae70ac8c5dcc29b15eea6f2) 시장 후보마다 최신만 일치, 이전만 일치, 양쪽 일치, 일치 없음을 나눈다. 이전 기록은 예정 직전까지 유효했고 예정 시각 또는 그 뒤에 수정된 버전이다. 관측일과 확인일 일치를 구분하며 동일 일정의 여러 이전 버전은 한 ID 아래에 모은다. 서로 다른 일정이 각각 일치하는 경우와 한 일정이 양쪽에 공통인 경우를 구분한다.

[3333~3336차](https://github.com/whsmac/investlab-test-pages/commit/a6dfbc694e2fbacdc49674af1c9218458d0dd60e) 일정별 버전에서 취소·재등록, 한국 날짜, 예정 시각, 제목, 출처 변경을 함께 표시한다. 변경 기록 시각은 변경 전 예정 시각과 비교한다. 시간대 표기가 달라도 같은 순간이면 연기나 앞당김으로 보지 않는다. 시각이 없거나 한쪽이 취소 상태면 시간 차이를 계산하지 않는다.

[3337~3340차](https://github.com/whsmac/investlab-test-pages/commit/537e3a6859986e92bb10d748a7468bea46fb78ac) 예정 후보를 한국 날짜와 분야별로 모아 같은 시각의 일정과 시각 미확인을 분리한다. 취소와 예정 시각 경과 자료는 예정 후보에 더하지 않는다. 날짜 일치와 예정 시각 경과는 실제 발표, 영향, 최초 가용 시각을 입증하지 않는다.

## 검사

아래 다섯 배치 모두 GitHub 격리 화면 143건과 Pilot 114건 및 3건을 통과했다. 실패와 건너뜀은 모두 0건이다.

- 3323차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51533216052) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51533216095)
- 3328차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51533451678) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51533451848)
- 3332차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51533613730) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51533613699)
- 3336차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51533792522) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51533792479)
- 3340차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51533967169) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51533967185)

로컬 공통 알림·시장 사건·일정·관련 연구자료 44건, 원장·요구사항 등 67건, 피드백 2건과 TEST 기준 13건 통과. 핵심 73개 시험표 초안의 25-50에 관련 연구자료 후보 시험을 추가해 6개 시험 파일을 연결했다.

## 판정과 인계

25-50은 실제 발표 확인, 원자료 최초 가용 시각과 자동 알림 발행이 미확인이라 P4 유지. 587개 요구사항 보존. P0 357 · P3 74 · P4 76 · P5 80. 핵심 잠정 56/73 · 운영수용 0. 핵심 시험은 2866차 후보 부분 확인이며 실데이터 읽기 전용 검증 미완료. 실사용 테스트 준비 및 TEST 검토 기준 미충족.

[1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md) 유지. 수집 중인 항목·기간·필드를 포함해 기존 경로를 우선 사용한다. 이번 작업은 기존 코드와 합성 자료에 한정했다. 1단계 재수집·추가 검증, 신규 수집, DB 변경 없음. TEST 배포·main 병합·이메일 발송·모델 적용·OP-01~57·23-183·184·217 등 기존 보류 유지.
