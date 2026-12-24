# 3216차 지식센터 재조회와 최초 유사패턴 경로의 성과 대조

2026-12-24 KST · [3199차 인계](residual-3199-research-dates-20261224.md) 후속

## 19 및 19-18 구현

[3200~3205차](https://github.com/whsmac/investlab-test-pages/commit/7ae2ad9034d4dd6cfb49ce7eb624c0cb729f5889) 09에서 유사 사례가 없는 경우와 1~2건인 경우를 구분한다. 12는 사용자가 지정한 동일 분석조건의 개인 연구기록 1~30개를 읽는다. 기준일 중복은 거부한다. 조회 종료일까지 저장된 마지막 후속 기록만 사용하며 나중에 저장한 이력에서 과거값을 가져오지 않는다. 파일의 선언일이 실제 최초 가용 시각을 보장하지 않는다.

최초 중앙 경로가 없는 경우와 미관측·진행 중·공백을 구분한다. 완료된 표본은 기준일 순으로 앞서 포함한 수익률 구간과 겹치면 제외한다. 앞선 종료일을 다음 기준일로 쓰는 경우는 허용한다. 한 기준일당 종료 관측 하나로 중앙 수익률과 보합의 평균 절대오차를 비교하고 방향 일치 건수를 표시한다. 표본 내 오차 감소만으로 예측력을 인정하지 않는다.

[3206~3211차](https://github.com/whsmac/investlab-test-pages/commit/9ac3d7e38d7340adfaff65e4dd74ab4b134f3d70) 13의 선택 버전에서 종목·기준일·근거 키가 일치할 때 사용자 동의 후 09로 이동한다. 주소에는 지수와 날짜 및 관측 기간만 담는다. 기존 파일을 직접 선택해야 하며 동일 원본 여부는 미확인이다. 09에서 12의 대조 화면을 새 탭으로 열어 직접 저장본을 선택할 수 있다. 관측일을 선택하면 최초 중앙값·과거 사례 10~90백분위와 관측 수익률 및 차이를 볼 수 있다. 선택은 종료일 집계에 영향을 주지 않는다.

[3212~3214차](https://github.com/whsmac/investlab-test-pages/commit/5b349e105be8bbf2c961cef6793a59957907b83e) 파일 안의 사례별 후속 경로로 계산한 분위수와 최초 요약 또는 종료 수익률이 다르면 집계를 중단한다. 값은 자동 수정하지 않는다. 1단계 시세를 다시 읽거나 검증하지 않는다.

## 검사와 판정

- 3205차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51512119814), [파동 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51512119781), [Pilot 114건 및 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51512119828) 통과.
- [3211차 화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51512557848) 및 [3214차 화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51512813332)은 forecast-view.browser.test.mjs의 point 변수 중복 선언으로 각 128/129였다. 3214차에서 09의 합성 파일을 내보내 두 저장 시점별 관측일 목록과 미완료 집계 제외를 대조하는 검사는 통과했다.
- [3215차 검사 변수 수정](https://github.com/whsmac/investlab-test-pages/commit/4a2f303f23ccb9693aba4472d38becccb87639f8) 후 [화면 143/143](https://github.com/whsmac/investlab-test-pages/actions/runs/51513335827), [Pilot 114/114 및 3/3](https://github.com/whsmac/investlab-test-pages/actions/runs/51513335813) 통과.
- 로컬 패턴·지식센터 51건 통과. 내부 불일치 차단 보완 후 성과 단위 6건 통과. 중복 범위는 합산하지 않는다. 원장·요구사항 67건, 피드백 2건, 시험 기준 12건 통과.
- 다음 핵심 시험표 초안 73행에서 19에 성과 계산, 예측성과 화면, 지식센터 사례 및 재조회 검사를 연결했다. 준비 판정 시점에 공식 후보를 다시 고정하고 그 커밋의 시험표와 실제 결과를 연결해야 한다.

587건 보존. 개발 완료 357건, P3 74건, P4 76건, P5 80건. 핵심 잠정 56/73, 운영수용 0. 19와 19-18은 P3 유지. 반복 행동·형성 및 이탈 원인, 당시 가용 자료에 따른 실제 성과 지속 검증은 미확인이다. 다음은 19-14의 동일 표본 6개 비교 실험에서 조건별 누락과 공통 표본 분리 여부를 조사한다.

핵심 시험은 2866차 부분 확인, 실데이터 읽기 전용 검증 미완료. 판정 수와 별개인 실사용 준비 조건 미충족. 400건도 요구하는 TEST 검토 조건 미충족. [1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md) 유지. 외부 수집, 1단계 재수집·추가 검증, 운영 데이터 변경 없음. TEST 배포·main 병합·실제 이메일·모델 적용·OP-01~57·23-183·184·217 등 기존 보류 유지.
