# 3100차 연구 화면 그래프 기간 선택과 확대·축소

2026-12-24 KST · [3083차 적용 내역](residual-3083-chart-ranges-20261224.md) 후속

## 범위와 판정

23-116 원문은 “그래프 기간 선택 및 확대·축소 기능의 전체 연구 모듈 공통 적용”이다. 이전 18곳에 이어 별도 방식으로 그리던 6곳의 시계열에 공통 조작을 연결했다. 현재 7개 연구 화면의 기간축 결과 그래프를 대상으로 개발 완료로 전환한다. 화면이 공유하는 모듈을 중복 산입하지 않는다.

|구현|사용자가 범위를 바꿔도 유지되는 내용|
|---|---|
|[3084~3090차](https://github.com/whsmac/investlab-test-pages/commit/c62075c48f6faf93ae016ae58b92958419a5188d) 위험 점수·국면 후보|현재 국면의 기준일은 원래 마지막 시점이다. 과거 구간의 끝을 현재로 표시하지 않는다.|
|금리 인상 전후 비교|기준점과 표의 원래 값은 유지하며 결측을 선으로 연결하지 않는다.|
|기관 전망 전제|발표점과 목표 구간은 표시 범위만 자른다. 새 전망값을 추정하지 않는다.|
|[3091~3094차](https://github.com/whsmac/investlab-test-pages/commit/0ffc5203594a647a3fb244d04d79c0427c1ead55) 평가액·브리핑 복합 징후|원래 기준액·입출금·전략 비교 결과와 분야별 전체 집계·원문 목록을 유지한다.|
|[3097~3098차](https://github.com/whsmac/investlab-test-pages/commit/dc22e6f1adc7654efe2951454cab0ede1b2ba5b3) 기관 발표 변경·목표 기간·누적 오차 및 [3099차 예측 상세](https://github.com/whsmac/investlab-test-pages/commit/dfc1f0948d8f2b7d056a471738712aad1f681ac6)|12,000일까지 일별 좌표를 사용한다. 더 긴 기간은 입력 날짜와 양 끝을 보존하고 보조 눈금을 최대 999개 추가한다. 이 경우 이동 단위는 표시 좌표다. 보조 눈금에 관측값을 만들지 않는다.|

[연결 목록 시험](../../../tests/phase2-chart-coverage.test.mjs)은 시장 종합현황·유사패턴·중장기·이벤트·예측성과·지식센터·기관 전망에서 불러오는 모듈을 따라가 그래프 코드와 공통 조작 연결 수를 확인한다. 화면별 연결 26개, 중복 제외 모듈 24개다. 이 수는 그래프 개수나 추가 판정 수와 다르다. 분석 시작·종료일 입력기, 사진 처리, 원래 축을 쓰는 사건 표시와 기간축이 없는 구성도는 독립 기간 선택 대상에서 제외했다. 단일 날짜의 발표·평가는 그대로 표시한다.

## 검사와 인계

- [3090차 화면 134건](https://github.com/whsmac/investlab-test-pages/actions/runs/51482799777)과 [시나리오 258건](https://github.com/whsmac/investlab-test-pages/actions/runs/51482799831) 통과. [3094차 화면 131/134](https://github.com/whsmac/investlab-test-pages/actions/runs/51483018519)에서 평가액 검사에 동적으로 바뀌는 그래프 설명이 포함됐다. [3095~3096차](https://github.com/whsmac/investlab-test-pages/commit/c239c2b23f3e045f054bd912e53a5a04261a9830)에 그래프 영역만 제외하고 나머지 계산 결과와 표를 비교해 [141/141 통과](https://github.com/whsmac/investlab-test-pages/actions/runs/51484083726).
- 3099차 로컬 연결·표시 구간·예측 상세 51건 통과. 합성 입력으로 12,000일과 12,001일 경계, 먼 목표일, 중복 날짜와 확대 조작을 확인했다.
- [3098차 시나리오 258건](https://github.com/whsmac/investlab-test-pages/actions/runs/51485323117), 3099차 최종 구현 기준 [화면 141건](https://github.com/whsmac/investlab-test-pages/actions/runs/51485422041/job/159107951374)과 [Pilot 단위 114건·브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51485422168) 통과. 3100차 원장·요구사항 67건, 피드백·TEST 기준 9건 통과.
- 587개 원문 보존. P0 357, P3 74, P4 76, P5 80. 핵심 수정요청 잠정 56/73, 운영수용 0. 10은 화면 구성 원칙 전반이 대상이므로 별도 대조한다. 23-129·130의 실기기 및 전체 모바일 최적화 인수는 브라우저 모사로 대체하지 않는다.
- 다음 작업은 10의 화면별 적용 근거 중 01~09 공통 항목과 종합현황 전용 항목을 구분해 실제 누락을 보완하는 것이다. [인계 원칙](../DEVELOPMENT_HANDOFF.md)에 따라 신규 수집 전 1단계 수집 완료·진행 중 항목, 기간, 필드와 경로를 먼저 확인하고 중복 구간은 재검증 없이 그대로 사용한다. 이번 작업에서 외부 자료 수집과 1단계 데이터 추가 검증은 없었다.
- [TEST 기준](../TEST-REVIEW.md)의 2866차 후보 핵심 시험은 부분 확인이며 실데이터 검증은 미완료다. 실사용 테스트 준비 및 TEST 검토 모두 미충족. 배포·main 병합·모델 적용·실제 이메일 발송과 기존 보류 유지.
