# 2585차 장기 그래프 최적화 개발 판정 및 검사 기록

기준 3e17405, 기능 변경 ce6e8fe7342edd789515f8189c77e47eeb09bd6f. 23-127 장기 그래프 및 연구자료 로딩 최적화를 개발 완료로 판정한다. 587개 원문은 보존하고 원장과 작업 순서의 해당 ID만 B에서 A, P3에서 P0으로 옮겼다.

## 개발 근거

[738차 경로 축약](residual-738-dense-chart-render-20261217.md) 및 [741차 기간 변경 시 재사용](residual-741-chart-period-reuse-20261217.md)에 더해 장기 자료에서 사건 상세를 열기 전에 전체 구성 구간을 그리던 문제를 해소했다. 오차 확대 구간별로 전체 사건을 다시 훑던 부분도 개선했다. [2584차 기존 이력 측정](residual-2584-offline-history-20261223.md)에서 두 지수 각각 5,032개 관측값을 이용해 경로 축약 및 극값 보존과 집계 건수를 확인했다. 기기별 체감 성능과 운영수용은 미확인이다.

|구현 기록|로컬 통과|유지한 범위|
|---|---:|---|
|[2571~2573차 장기 사건 분류](residual-2571-2573-event-review-20261223.md)|57|23-45 실제 원인 독립성 보류|
|[2574~2576차 오차 구간과 사건 대조](residual-2574-2576-forecast-events-20261223.md)|39|24-16 전체 공통 그래프 및 원자료 확인 보류|
|[2577~2579차 기관별 오류와 확보 이력](residual-2577-2579-collection-history-20261223.md)|26|21-6·9 실제 재시도와 공통 DB 통합 보류|
|[2580~2582차 시나리오 경계 비교](residual-2580-2582-scenario-boundaries-20261223.md)|20|16-10 검증 기반 확률 보류|

[2573차](https://github.com/whsmac/investlab-test-pages/actions/runs/51302614056), [2576차](https://github.com/whsmac/investlab-test-pages/actions/runs/51302927971), [2579차](https://github.com/whsmac/investlab-test-pages/actions/runs/51303198444) 각각 화면 120/121 통과. 대량 사건 검사에서 식별자 문단을 구간으로 한 개 더 세었다. 2583차 검사 범위를 구성 구간 컨테이너의 직속 문단으로 한정했다. 기존 기대값과 기능은 유지했다.

[2583차 화면 검사](https://github.com/whsmac/investlab-test-pages/actions/runs/51303543475/job/158484394232) 121/121 통과, 실패·생략 0건. 201개 사건과 1,200개 구간을 복원한 뒤 페이지당 15개 사건, 닫힌 상세 0개 구간, 펼친 상세 15개 구간과 안내 1개, 양쪽 페이지 이동을 확인했다. [Pilot 회귀 검사](https://github.com/whsmac/investlab-test-pages/actions/runs/51303543468)와 [2579차 D5 검사](https://github.com/whsmac/investlab-test-pages/actions/runs/51303198246) 통과. 판정 갱신 후 원장·요구사항·지표 계획 63건, 피드백·TEST 기준 5건 통과.

## 현황

개발 완료 317/587, P3 78, P4 112, P5 80. 운영수용 0. 핵심 수정요청 잠정 48/73. 전체 핵심 시험 미확정 및 5개 지표 실데이터 읽기 전용 검증 보류로 실사용 준비 미완료. TEST 검토 불가. 배포와 main 병합 미승인. 23-183·184·217 및 기존 보류 유지.
