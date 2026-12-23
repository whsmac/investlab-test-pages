# 2570차 구현 및 판정 대조

기준 8d3abc1. 기능 변경 최종 커밋 691556a6ea6833a5b490bed32201efec488e7da0. 이 문서는 검사와 보류 사유를 기록한다.

|차수 및 근거|로컬 통과|전체 판정을 보류한 범위|
|---|---:|---|
|[2556~2559차 두 지수의 위험 변화와 해제](residual-2556-2559-risk-history-20261223.md)|57|14-3·4·6 실제 위험 신호 및 오경보 검증|
|[2560~2562차 국면 변경 전 발표](residual-2560-2562-transition-20261223.md)|91|22-47 실제 전환 시각과 발표 선행성|
|[2563~2565차 가상거래 반영 보호](residual-2563-2565-strategy-20261223.md)|169|22-19 공동 자료 연계|
|[2566차 사후 작성 근거 분리](residual-2566-risk-evidence-20261223.md)|75|14-6 출처 검증·신뢰도 보정|
|[2568~2569차 기관별 형성 근거 비교](residual-2568-2569-formation-20261223.md)|30|19 반복 행동 가설의 실증 근거 및 잔여 세부 요구|

## 격리 검사

[2559차](https://github.com/whsmac/investlab-test-pages/actions/runs/51298636855/job/158467711419) 화면 115/115 통과. [2562차](https://github.com/whsmac/investlab-test-pages/actions/runs/51299020293), [2565차](https://github.com/whsmac/investlab-test-pages/actions/runs/51299421097), [2566차](https://github.com/whsmac/investlab-test-pages/actions/runs/51300009586)는 국면 사후 비교에서 동일 검사 1건이 각각 실패했다. 집계에서 제외한 판단과 포함한 판단의 펼침 버튼이 동시에 선택됐다. 2567차 2e26757에서 두 버튼을 제목으로 구별하고 중복 제외 사유 필터와 먼저 포함된 판단 표시를 추가로 검사했다. 기존 포함 표본 및 근거 검사는 유지했다.

[2567차 수정 후](https://github.com/whsmac/investlab-test-pages/actions/runs/51300217928/job/158473107834) 및 [2569차 최종 기능 변경](https://github.com/whsmac/investlab-test-pages/actions/runs/51300579774/job/158474326149) 화면 검사 각각 121/121 통과, 실패·생략 0건. 로컬 Chromium 부재로 실행하지 못한 스트레스 화면 검사를 포함한다. [2569차 Pilot 회귀 검사](https://github.com/whsmac/investlab-test-pages/actions/runs/51300579823) 통과.

원장·요구사항·지표 계획 63건, 피드백 및 TEST 기준 5건 통과. 검사 간 중복은 합산하지 않는다.

## 판정

587건 보존. 개발 완료 316건, P3 79건, P4 112건, P5 80건. 운영수용 0건. 23-183·184·217 보류 유지. 잠정 핵심 수정요청 48/73건. 전체 핵심 시험 미확정, 5개 지표 실데이터 읽기 전용 검증 보류. 실사용 준비 미완료, TEST 검토 불가. TEST 배포와 main 병합 미승인. 기타 기존 보류 유지.
