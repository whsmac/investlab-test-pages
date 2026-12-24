# 3164차 조건별 표본과 국면·급등락 연구 대조

2026-12-24 KST · [3150차 인계](residual-3150-pattern-review-20261224.md) 후속

## 구현과 판정

|요청|변경한 기능|남아 있는 판정 조건|
|---|---|---|
|23-45|[3151~3154차](https://github.com/whsmac/investlab-test-pages/commit/c5e8466b92b11245d67e5d395aede111d2a56c07) 수익률·종가 기준별 비중복 표본과 제외 근거를 10건씩 끝까지 조회한다. 제외 신호 종료일로 찾으면 해당 신호와 실제 선택한 비교 구간을 함께 표시한다. 기준 종가만 공유하면 종가 기준에서만 제외한다.|기간 중복 제거와 사용자 사건 분류를 분리한다. 실제 원인의 독립성은 미확인이다.|
|25-55|[3155~3158차](https://github.com/whsmac/investlab-test-pages/commit/bbdc1c8c51c92d096afd1243b2ef1676a949272b) 계획 순서를 유지해 인접한 두 환경의 추세·변동성 변경과 동일 분류를 구분한다. 누락·미분류 계획을 건너뛰지 않는다. 앞 종료일과 다음 기준일이 달라도 보류한다.|과거 두 시점의 환경 비교다. 실제 국면 전환과 경보 발령 근거는 미확인이다.|
|25-53·54|[3159~3162차](https://github.com/whsmac/investlab-test-pages/commit/65d7d13bc2daf19aa33fef8f2cd01af2ad057dcf) 같은 계획 기준일의 모델별 양방향 경보 조합과 관측, 확률과 기준값, 양쪽 충족 순서와 간격을 대조한다. 평가 제외·계획 없음·발행 기록 일치 범위 밖을 구분하고 해당 확률은 표시하지 않는다.|실제 사전 신호 검증 및 사용자 경보 보류. 로컬 검토 결과는 모델에 반영하지 않는다.|

## 다음 후보 시험 범위

[3163차](https://github.com/whsmac/investlab-test-pages/commit/50f6ef897bd48feffecc108cee652a0dd19d89ee) [초안 생성 절차](../TEST-REVIEW.md#3163차-다음-후보-시험표-초안)를 추가했다. 로컬 복제본에서 기존 73개 요청과 79개 파일에 후속 범위를 합쳐 고유 파일 89개를 모두 미확인으로 초기화했다. 공식 후보를 갱신하지 않았다. 실사용 준비 판정 때 해당 버전의 시험표와 실제 결과를 연결한다.

## 검사

- 3154차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502304152), [이동평균 157건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502304230), [Pilot 단위 114건과 화면 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502304143) 통과. 합성 신호 1,200개에서 수익률 기준 1,200건과 종가 기준 600건의 마지막 페이지 및 제외 신호 검색을 확인했다.
- 3158차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502542468), [파동 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502542476), [Pilot 단위 114건과 화면 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502542565) 통과.
- 3162차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502718161), [Pilot 114건 및 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502718212)과 3163차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502929698), [Pilot 114건 및 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51502929695) 통과.
- 로컬 사건 79건, 경보 연구 44건과 후속 양방향 관련 18건, 원장·요구사항 67건, 피드백 2건과 시험 검토 12건 통과. 중복 검사는 합산하지 않는다.

## 인계

네 요청 모두 P3 유지. 원문 587건 보존. P0 357 · P3 74 · P4 76 · P5 80. 핵심 잠정 56/73, 운영수용 0. 핵심 시험 2866차 후보 부분 확인, 실자료 읽기 전용 검증 미완료. 실사용 준비 및 TEST 검토 미충족. [재사용 원칙](../DEVELOPMENT_HANDOFF.md)에 따라 신규 수집이나 1단계 자료 재수집·재검증 없이 합성 자료를 사용했다. TEST 배포·main 병합·실제 발송·모델 적용·23-183·184·217 등 기존 보류 유지.

다음은 19의 연구가설·검증결과 연결과 23-84의 미검증 결과 자동 반영 방지를 함께 검토한다. 이미 확인한 고정 설정 보호는 반복하지 않고 이력 복원과 조건 변경 후 화면에서 이전 판정이 남는지 확인한다.
