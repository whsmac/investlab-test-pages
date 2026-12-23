# 2835~2848차 주요 사건과 지수·전망점의 날짜 연결

## 24-16 개발 범위

[2834차 날짜 경계](residual-2834-event-clock-20261224.md)를 바탕으로 [공통 조회 함수](../../../src/analysis/phase2-statement-dates.mjs)와 [표시 함수](../../../src/ui/phase2-statement-dates.mjs)를 연결했다. 금색 선은 사건 날짜, 원은 관측값, 보라색 사각형은 해당 날짜에 제공된 모델 전망점이다. 목록에서 시각과 원문을 확인할 수 있다. 날짜 좌표 없이 관측 순번만 있는 그래프에서는 사건일을 다른 거래일에 옮기지 않는다.

|화면|연결한 범위|오해 방지|
|---|---|---|
|08 시장 종합현황|지수별 종가, 관측·전망 연속 그래프와 과거 사례 종가|미래 순번 D+n에는 날짜를 추정하지 않음. 가상 예제의 연속·사례 그래프 제외|
|09 과거 유사패턴|일봉, 현재와 과거 비교, 상대 가격, 선택 사례 이후 수익률, 공개한 사후 경로 및 최초 고정 경로|기준 종가 100 환산값과 원 종가 구분. 사후 자료는 공개한 범위에 한정|
|10 시장 구조·중장기 전망|과거 지수·선택된 자체 전망점|표시기간 안에서 분석 기준일까지만. 기관 전망·사용자 가정 제외|
|11 시장 주요 이벤트|종가·이평선·월말, 사건 전후, 급락·급등·주별 그래프|주·월말 관측일과 사건일이 다르면 해당 점에 표시하지 않음|
|12 예측성과·자료 관리|조회 모델과 버전별 해당일 입력 전망점 및 지수|관측점·전망점 개별 대조. 제공되지 않은 점은 보간하지 않음|

## 실자료와 시험 입력

[기존 실자료 대조](residual-2834-event-clock-20261224.md)의 지수별 11개 발표일과 NDX 휴장 4일을 재사용했다. [추가 대조](../../../scripts/replay-event-paths.mjs)는 저장된 history.json의 해시를 대조하고 2024년 물가·고용·연준 발표 3건을 기준으로 각 지수에서 발표 5관측일 전까지의 자료만으로 기존 가격형·기술형 사례를 조회했다. 과거 사례 후속기간은 조회 구간 시작 전에 종료해야 한다.

나스닥100과 S&P500에서 각각 6개, 합계 12개 사후 모의 경로 지점을 예측성과 화면의 날짜별 상세 함수와 대조했다. 한 경로에서 발표일 입력점을 제거했을 때 그 경로만 값이 비었고 다른 경로는 유지됐다. 실제 발행 기록은 0건이다. 이 결과로 당시 정보 가용성, 발행 진위, 예측력 또는 인과관계를 판정하지 않는다. 화면 검사는 합성 가격과 전망을 사용했다.

## 실행 기록

- [2839차 1cf918a](https://github.com/whsmac/investlab-test-pages/commit/1cf918a2d1bff2066eb54eef921754c41d13c1f6)에서 [화면 126건](https://github.com/whsmac/investlab-test-pages/actions/runs/51400301692/job/158817590458), [시나리오 251건](https://github.com/whsmac/investlab-test-pages/actions/runs/51400301727), [Pilot 114건과 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51400301711) 통과. 로컬 사건·거래일 60건 통과.
- [2843차 dce8d9c](https://github.com/whsmac/investlab-test-pages/commit/dce8d9c5e2972690c95f3b257b57f2041317f051)에서 [화면 126건](https://github.com/whsmac/investlab-test-pages/actions/runs/51400691239/job/158818961473), [이동평균 147건](https://github.com/whsmac/investlab-test-pages/actions/runs/51400691285), [파동 단위 76건과 브라우저](https://github.com/whsmac/investlab-test-pages/actions/runs/51400691261), [Pilot 114건과 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51400691188) 통과.
- [2847차 d71bd35](https://github.com/whsmac/investlab-test-pages/commit/d71bd35927753a75b78192583b6d45fbf02204e3)에서 [화면 126건](https://github.com/whsmac/investlab-test-pages/actions/runs/51401063680/job/158820273775), [Pilot 114건과 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51401063707) 통과. 관측·사례·사후 범위 로컬 14건 통과. 2815차 고정 후보 이후의 변경 범위 검사다.

## 2848차 판정

원장 24-16의 표식·간략 목록과 공통 그래프 표시 범위를 B에서 A로 전환한다. 실제 종가와 발표일은 보관 이력, 모델별 좌표는 합성 자료와 사후 모의 경로를 사용했다. 실제 발행 경로의 검증은 운영수용과 예측성과 검증에 남긴다. 날짜가 없는 상대 순번 그래프와 모든 연구용 시각화의 영구 참조까지 포함하는 23-88은 P3로 유지한다. 신규 수집·DB 변경·모델 적용·이메일 발송·배포·main 병합은 없었다.

587개 ID, 기존 완료 330건과 기존 잔여 기록을 보존했다. 852차 보류 근거 및 2848차 전환을 함께 검사한다. 원장·요구사항 67건, 피드백·TEST 기준 5건 통과. 개발 완료 331/587, 잠정 핵심 56/73, 운영수용 0. P3 74건, P4 102건, P5 80건. 23-183·184·217과 기존 보류 유지. 핵심 시험 부분 확인과 미국 5개 지표 읽기 전용 검증 미완료로 실사용 테스트 준비 및 TEST 검토 보류.
