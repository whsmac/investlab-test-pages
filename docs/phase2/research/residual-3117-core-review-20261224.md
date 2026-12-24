# 3117차 공통 화면·사건 집계·경보 연구·자료 확인 범위

2026-12-24 KST · [3100차 그래프 적용](residual-3100-chart-coverage-20261224.md) 및 [Muse 23차 우선순위](../TEST-REVIEW.md) 후속. 기준 커밋 [8e18838](https://github.com/whsmac/investlab-test-pages/commit/8e18838ef539f057e321b047087c936029775ec2).

## 10 공통 적용 대조

[2687차 범위](residual-2687-period-review-20261223.md)의 01·02 투자관리와 시장예측 그룹, 05·09 지수 및 모델의 설명형 명칭, 08 요약과 근거 분리를 7개 목적지에서 대조했다. 뉴스는 13 지식센터에 통합되었고 현재 기관 화면은 14다. 03·04·06·07은 아래와 같이 해당 정보를 제공하는 위치에서 확인한다.

|화면|화면 역할과 해당 근거|연결 시험 파일 (tests 폴더)|
|---|---|---|
|08 종합|03 지수별 기준일·등락·고점, 04 위험수준과 판단 보류, 06 이평선·기간, 07 관측과 전망 경로. 08 사례 근거는 상세 조회|market-overview.browser.test.mjs, overview-risk-review.browser.test.mjs, overview-continuous-path.browser.test.mjs|
|09 유사패턴|03·06 비교일과 실제 구간, 사례별 원래 경로와 후속 경로. 관측과 사례의 가정 분리|pattern-research.browser.test.mjs, expanded-candidate-pattern-detail.browser.test.mjs|
|10 중장기|04 국면과 변화 방향, 06·07 과거 평가액과 가정 구분. 중장기 전략 및 상세 근거로 이동|phase2-regime-direction.browser.test.mjs, phase2-allocation-replay.browser.test.mjs|
|11 사건|03·06 시장과 기간 선택, 사건 표시에서 개별 근거로 이동. 급등락 빈도와 실제 경보 구분|market-inflection.browser.test.mjs|
|12 성과|03·07 기준일·목표일과 실제 관측 구분, 예측 버전·누락·보류 근거|forecast-view.browser.test.mjs, warning-review.browser.test.mjs|
|13 지식·뉴스|출처·기록 날짜·원문과 집계 분리. 복합 징후는 기록일만 표시|knowledge-briefing.browser.test.mjs|
|14 기관|03·07 발표시각·목표구간·수정 이력 분리. 미확보 전망 보류|phase2-institution-group-summary.browser.test.mjs, phase2-institution-target-timeline.browser.test.mjs|

- [3101~3103차](https://github.com/whsmac/investlab-test-pages/commit/14247f00e0f6b67cf6eb3a794555fd4ea27557fa) 본문 확대를 목록·용어 설명·하위 제목까지 확장했다. 표·그래프·대화상자 자체는 제외했다. 사건 화면의 나스닥100 지수명을 보완했다. 지식센터 체험 계정 A·B·C와 사건 상대일 D는 모델 식별자가 아니다.
- 7개 화면의 메뉴·초점·터치·상세 전환은 phase2-navigation.browser 및 phase2-mobile-research-readability.browser, 그래프 연결 목록은 phase2-chart-coverage, 명칭은 phase2-display-inventory 및 phase2-research-display 시험을 활용했다. 위 표는 기존 구현 근거를 포함하며 전 항목을 실기기에서 다시 시험했다는 뜻이 아니다.
- [3111~3112차](https://github.com/whsmac/investlab-test-pages/commit/6532a848d5a211486e506e8404923391a67f5e80) 드래그·두 손가락 확대 도중 화면이나 그래프 폭이 바뀌면 기존 좌표를 버린다. 선택 기간과 실행 이력은 보존한다. 모의 화면 전환과 실제 기기 인수를 구분해 10은 P4 유지.

## 핵심 연구 기능

- 23-45는 변동 조건마다 수익률 구간이 연쇄적으로 겹치는 묶음 수와 가장 큰 묶음의 신호 수를 자동 표시한다. 기준 종가만 공유하면 분리한다. 1,200개 신호를 사용자 사건 201건으로 복원해도 기간 묶음은 1,200개다. 미관측과 0건을 구분하며 원인 독립성은 미확인이다.
- [3104~3106차](https://github.com/whsmac/investlab-test-pages/commit/132dfe3e123c84ed76d6e424aa97d2c6dc04b2c2) 및 [3107~3109차](https://github.com/whsmac/investlab-test-pages/commit/1b4995d06f92e0a4f229e15515654b4d5f689e7d) 급등·급락 계획, 버전 대조, 판정 변경, 급락 계획, 국면 분류, 지표 대조, 기간별 관측의 첫 100건 제한을 해소했다. 20건씩 이동하거나 같은 기준일의 복수 행을 확인한다. 입력과 집계는 변경하지 않는다. 25-53·54·55의 실제 경보 및 국면 전환 검증은 보류한다.
- [3110차](https://github.com/whsmac/investlab-test-pages/commit/261f1dc24f4161202948265b617a00ff95f59e9e) 통과 판정 시 시험표와 결과의 후보 SHA, 실행 경로별 파일 집합, 근거 참조를 대조한다. 후보는 아직 2866차 부분 확인이다.
- [3113~3115차](https://github.com/whsmac/investlab-test-pages/commit/abf0c2bb4589716b9cd68f8e2e564bde325a382c) [기존 H.6 저장 기록](board-h6-m2-release-20261222-verified-20261223.json)을 08 지표 화면에 연결했다. 2026-12-22 발표본 관측월 2025-07~2026-11 17행, 저장 문서 1건 일치와 [CFTC 기록](../private-release-tff-20261224.json)을 각각 표시한다. 기존 저장 대조 기록의 표시만 확인하며 DB 수치 재조회·최초 가용 시각 입증은 하지 않았다. 관측월·발표일·저장 확인일은 최초 이용 가능 시각을 대신할 수 없다.

## 검증 및 인수인계

- [3103차 화면 141건](https://github.com/whsmac/investlab-test-pages/actions/runs/51489820813), [이동평균 155건](https://github.com/whsmac/investlab-test-pages/actions/runs/51489820931), [파동 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51489820832), [Pilot 114+3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51489820806) 통과.
- [3106차](https://github.com/whsmac/investlab-test-pages/actions/runs/51490051683) 및 [3109차](https://github.com/whsmac/investlab-test-pages/actions/runs/51490183079) 화면 각 141건 통과. 합성 102행의 마지막 페이지·중복 기준일·빈 결과·복원 및 상세 행 이동 확인.
- [3112차](https://github.com/whsmac/investlab-test-pages/actions/runs/51491188896) 및 [3115차](https://github.com/whsmac/investlab-test-pages/actions/runs/51491472930) 화면 141/142. 두 손가락으로 확대해도 표시 구간이 40개에서 줄지 않았다. [3116차](https://github.com/whsmac/investlab-test-pages/commit/f65e7491e527b03c40fac4f36482d5619bf777d7)에 높이 변화를 취소 조건에서 제외했다. 높이가 달라져도 가로 이동이 작동하는지, 390×844와 844×390 간 전환 시 진행 중인 이동·확대만 취소되는지 확인했다. [화면 142/142](https://github.com/whsmac/investlab-test-pages/actions/runs/51492422919/job/159131237668), [Pilot 114+3](https://github.com/whsmac/investlab-test-pages/actions/runs/51492422942) 통과.
- 로컬 검사 중 지수·모델 명칭 11건, 미국 지표 화면·계획 17건, 원장·요구사항 67건, 피드백 2건과 시험 검토 9건 통과. 묶음에 공통으로 포함된 시험은 합산하지 않는다.
- 587개 원문·판정 보존. P0 357, P3 74, P4 76, P5 80. 핵심 수정요청 잠정 56/73, 운영수용 0. 실사용 테스트 준비 및 TEST 검토 미충족. 배포·main 병합·모델 적용·실제 발송과 기존 보류 유지. 23-183·184·217은 판정하지 않았다.
- [인계 원칙](../DEVELOPMENT_HANDOFF.md)에 따라 신규 외부 자료, 1단계 자료 재수집·추가 검증, DB 쓰기 또는 새 자료 경로 없이 진행했다. 다음에는 25-50의 일정·관측 구분과 23-177의 후속 구간 표시를 함께 대조한다. 공표 시각이 입증되지 않은 자료는 과거 예측에 넣지 않는다.
