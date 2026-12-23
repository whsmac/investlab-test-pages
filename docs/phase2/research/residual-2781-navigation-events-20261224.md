# 2768~2781차 공통 화면 이동·그래프 조작과 복수 조건 사건 집계

2026-12-24 KST. [2687차 공통 적용 범위](residual-2687-period-review-20261223.md)와 [2655차 발표일 대조](residual-2653-2656-event-replay-20261223.md)를 이어간다.

## 10 · 메뉴와 본문 이동

[2768~2771차 85032df](https://github.com/whsmac/investlab-test-pages/commit/85032dfdce59984c9161a863c139c622cfc95f59)에서 7개 목적지의 통합 메뉴에 본문 이동과 항목 찾기를 추가했다. 뉴스 브리핑은 기존 지식센터 경로를 유지한다.

- 본문 이동은 현재 화면 제목으로 초점을 옮긴다. 찾기는 화면에 보이는 제목과 접힌 항목의 요약만 대상으로 한다. 접힌 내부 내용이나 다른 탭을 자동으로 열지 않는다.
- 공백을 제외한 검색, 아래 방향키와 Enter로 이동, Esc로 닫고 검색 버튼으로 복귀한다. 개인 자료 저장이나 네트워크 요청을 추가하지 않았다.
- 320·390·1280px에서 메뉴와 제목 이동 전후의 주소, 본문 상세 열림 상태와 체크박스 선택값을 대조했다. [화면 124건](https://github.com/whsmac/investlab-test-pages/actions/runs/51372586279/job/158721095958), [파동 76건과 브라우저](https://github.com/whsmac/investlab-test-pages/actions/runs/51372586370), [시나리오 251건](https://github.com/whsmac/investlab-test-pages/actions/runs/51372586321), [이동평균 145건](https://github.com/whsmac/investlab-test-pages/actions/runs/51372586523), [Pilot 112건과 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51372586319) 통과.

## 23-45 · 조건별 발생과 사건 수

[2772~2775차 5d5b345](https://github.com/whsmac/investlab-test-pages/commit/5d5b34513ab03ca9dda6e5aa69433c0ed584f199)에서 여러 조건을 선택하면 충족 합계, 중복 제외 신호, 사용자 분류 사건 수와 한 사건에 겹친 조건 수를 자동으로 집계한다. 같은 조건 안에서 한 사건의 여러 신호는 사건 한 건으로 센다. 계산 불가 조건이나 미분류 신호가 있으면 분포를 확정하지 않는다. 선택한 조건의 미분류 목록으로 이동할 수 있고 이 목록에서 선택 조건 밖의 구간이 함께 체크되어 있으면 등록을 막는다.

[화면 124건](https://github.com/whsmac/investlab-test-pages/actions/runs/51372990713/job/158722495359), [이동평균 147건](https://github.com/whsmac/investlab-test-pages/actions/runs/51372990763), [Pilot 112건 및 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51372990744) 통과. 로컬 사건 검사 55건, 원장·요구사항 등 67건 통과.

[대조 스크립트](../../../scripts/replay-announcement-groups.mjs)에 기존 확보 압축 파일의 research/history.json을 표준 입력으로 전달했다. 압축 파일과 내부 이력의 해시는 [기존 기록](../recovered-index-evidence-20261215.json)과 일치했다. 외부 수집 없이 두 지수의 각 발표일 종가와 1·3·5관측일 전 종가에서 상승·하락 1%와 3% 충족 여부를 다시 계산했다.

|집계 기준|결과|
|---|---|
|24개 조건 중 세 조건을 선택하는 모든 조합|2,024개 일치|
|전체 조건 충족 합계와 중복 제외 구간|37건과 31구간|
|뉴욕 날짜로 분류한 FOMC 발표일|7일|
|해당 조건 수별 발표일 분포|1개 1일, 4개 2일, 5·6·7·10개 각 1일|
|발표일 분류를 하나씩 빼고 복원|7회 모두 보류 후 동일 결과 복원|

발표일 일치는 사건 원인의 독립성을 입증하지 않는다. 실제 독립 사건 수는 미확인으로 두고 P3 유지.

## 10 · 공통 그래프

2776~2778차에는 입력 좌표 순서로 이전·다음 한 칸을 이동하는 버튼과 구간 시작·종료를 읽어주는 슬라이더 설명을 추가했다. 이동할 때 표시 폭을 유지하며 결측 자리를 건너뛰지 않는다. 달력 날짜와 D+시나리오 위치를 구분한다. 양쪽 경계와 자료가 없는 구간은 이동을 제한한다.

[855de40 화면 검사](https://github.com/whsmac/investlab-test-pages/actions/runs/51374306337/job/158727076285) 123/124. 사건 화면의 기존 44px 스타일이 버튼 높이보다 우선했다. 2779~2780차에는 해당 버튼의 선택자만 구체화했고 검사 기준 48px은 유지했다.

[수정 후보 a370af4](https://github.com/whsmac/investlab-test-pages/commit/a370af4b9cab494498548760279d51177e7cacfd)의 [화면 124/124](https://github.com/whsmac/investlab-test-pages/actions/runs/51375444684/job/158731095689), [Pilot 단위 112건 및 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51375444439) 통과. 사건 화면에서 한 칸씩 터치한 뒤 40개 관측 폭 유지, 확대·축소, 가로 전환을 확인했다. 종합현황에서는 D+2~D+11을 D+3~D+12로 이동 후 복원하고 결측일을 포함한 한 칸 이동과 전체 범위에서의 버튼 비활성화를 확인했다. 브라우저 모의 터치 결과이며 모든 동적 그래프 및 실기기 조작은 미확인으로 P4 유지.

## 2781차 판정

추가 구현의 변경 범위 검사만 기록했다. [2766차 고정 핵심 시험](core-2766-candidate-20261224.csv)과 서로 다른 버전의 시험 건수를 합산하지 않는다. 개발 완료 328/587, 잠정 핵심 53/73, 운영수용 0. 23-183·184·217 및 기존 보류 유지. 핵심 시험 부분 확인, 실데이터 읽기 전용 검증 미완료. 실사용 테스트 준비와 TEST 배포 검토 모두 보류. TEST 배포·main 병합·모델 적용·실제 이메일·권한 및 DB 변경 없음.
