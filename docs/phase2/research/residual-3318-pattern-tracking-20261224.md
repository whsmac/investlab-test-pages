# 3318차 최초 유사사례의 변화와 재검색 이력

2026-12-24 KST · [3296차 인계](residual-3296-event-cohorts-20261224.md) 후속

## 09 과거 유사패턴 · 20-5

[3297~3301차](https://github.com/whsmac/investlab-test-pages/commit/28de71494b6c7f99e721657728c27509b64e76b5) 최초 사례를 고정하고 선택한 두 저장일 사이의 거리 감소·증가·동일 횟수를 센다. 거리가 그대로인 동안은 직전 방향을 유지한다. 시작과 끝이 같아도 중간의 전환을 표시한다. 거리 한도와 같은 값은 한도 이내다. 구간에 거리 누락이 있으면 해당 사례의 방향 전환 집계를 보류한다. 각 경계 이동과 방향 전환에서 해당 기준일로 이동할 수 있다.

[3302~3306차](https://github.com/whsmac/investlab-test-pages/commit/6d0480fd1c97a8f647cee976208aceecca5f6e8b) 시작일과 종료일이 같은 구간의 첫 등장, 재등장, 계속 선택, 제외를 구분한다. 조회 구간 전의 이력도 참조한다. 첫 검색에 없던 사례도 나중에 다시 나타나면 재등장이다. 직전 선택 이후 미선택 횟수는 저장 시점 기준이며 관측일 수와 다르다.

[3307~3309차](https://github.com/whsmac/investlab-test-pages/commit/227107bb5e1afacef6f03822a7248809e79bdf63) 기존의 이전 파일 대조 결과에서 첫 10건 제한을 해제했다. 항목별로 좁히고 20건을 초과하면 날짜 검색과 페이지 이동을 제공한다. 한 날짜에 여러 항목이 바뀌어도 날짜 수는 한 번만 센다. 화면 필터는 일괄 기록 보류에 영향을 주지 않는다.

[3310~3313차](https://github.com/whsmac/investlab-test-pages/commit/5b742fc08aa2b6676aea6d6d3cd2a88c2304b6c3) 이전 파일 읽기 후와 일괄 계산 중, 이력 반영 직전에 검색조건과 날짜를 대조한다. 조건이 달라졌으면 기존 이력은 그대로 둔다. 최대 30건 기준으로 남은 수와 실제 입력에서 가능한 종료일을 안내한다. 여유가 없으면 종료일 조정 안내를 생략한다.

[3314~3317차](https://github.com/whsmac/investlab-test-pages/commit/a771bd252ad87a6defa3733ee67f18d7caa1c694) 검색 이력표에서 첫 등장 대비 또는 직전 선택 대비 원본·후속 가격 경로가 달라지면 거리 변화 표시를 보류한다. 같은 사례가 다시 선택됐는데 경로가 변경된 상태에서 고정 사례 거리 계산값을 함께 보낸 파일은 복원을 거절한다. 저장 파일을 수정하거나 서버에 전송하지 않는다.

## 검사

아래 다섯 배치 모두 GitHub 격리 화면 143건, Pilot 114건과 3건을 통과했다. 실패와 건너뜀은 0건이다.

- 3301차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51529647251) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51529647275)
- 3306차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51529843317) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51529843178)
- 3309차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51529968550) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51529968545)
- 3313차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51530162322) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51530162319)
- 3317차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51530443540) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51530443536)

로컬 추적·재현·분석 구간 74건, 원장·요구사항 등 67건, 피드백 2건과 TEST 기준 13건 통과. 핵심 시험표 73개 항목 초안에서 20-5는 위 세 단위 시험 파일과 과거 유사패턴 화면 시험에 연결된다.

## 판정과 인계

20-5는 원자료 최초 가용 시각과 정기 서버 추적이 미확인이라 P4 유지. 요구사항 587개 보존. P0 357 · P3 74 · P4 76 · P5 80. 핵심 잠정 56/73 · 운영수용 0. 핵심 시험은 2866차 후보 부분 확인, 실데이터 읽기 전용 검증 미완료. 실사용 준비 및 TEST 검토 조건 미충족.

[1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md)을 유지한다. 수집 중인 항목·기간·필드까지 기존 경로를 우선 사용한다. 합성 입력과 기존 코드로 작업했다. 1단계 재수집·추가 검증, 신규 자료 수집, DB 변경 없음. TEST 배포·main 병합·실제 이메일·모델 적용·OP-01~57·23-183·184·217 등 기존 보류 유지.
