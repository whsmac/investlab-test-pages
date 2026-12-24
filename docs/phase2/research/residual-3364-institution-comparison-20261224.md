# 3364차 기관 전망 비교 대상과 자료 보류 사유

2026-12-24 KST · [3341차 인계](residual-3341-market-schedule-20261224.md) 후속

## 27-29 기관 전망의 확보 자료 중심 표시

[3342~3346차](https://github.com/whsmac/investlab-test-pages/commit/48d533ade22143193b069c6eee5b6b2bbb31deaa) 두 입력 파일에서 그룹이 빠지거나 추가되면 반대쪽 파일에서 해당 그룹의 비교 조건을 대조한다. 해당 조건의 자료 없음, 범위만 발표한 이력, 동일 시각 발표 충돌, 여러 부문, 기준값·기준일 문제와 조회기간 밖 자료를 구분한다. 기간 밖 발표 ID는 차이 설명에 넣지 않는다. 이전 파일은 현재 그래프나 통계에 합치지 않는다.

[3347~3351차](https://github.com/whsmac/investlab-test-pages/commit/65ed4d467096c13dffabbd153b068283f1a9a942) 동일 지수·목표·정밀도·시나리오·단위와 수익률 기준으로 나눈 뒤, 두 파일의 전체 중앙값과 공통 그룹 중앙값을 함께 표시한다. 공통 표본은 금융그룹과 기관·부문이 같아야 한다. 이전보다 오래된 발표로 바뀌거나, 동일 시각에 ID 또는 수치가 바뀌거나, 같은 ID의 발표 시각이 달라진 경우는 별도 표시한다. 각 표본이 두 그룹 미만이면 중앙값을 보류한다. 파일 차이를 실제 전망 수정으로 판정하지 않는다.

[3352~3355차](https://github.com/whsmac/investlab-test-pages/commit/0c1b450ec966b35d587aacf62946b47848b36eb1) 등록 그룹별로 현재 파일에서 관측된 조건 전부 입력, 일부 입력, 전체 미입력을 구분한다. 수치 비교를 보류한 입력도 받은 자료로 센다. 등록 중복은 한 번만 센다. 조건 선택은 명단 대조에만 적용하고 미입력 그룹 명단은 기존 자료수집 탭에서만 표시한다. 기관별 실제 발표 의무나 미발표 여부는 추정하지 않는다.

[3356~3359차](https://github.com/whsmac/investlab-test-pages/commit/b30d1ced63eace387045c057f13a5d5d1eaab8da) 같은 기관·부문의 전제 문구를 두 파일에서 대조해 일치·다름·미입력 포함으로 분리했다. 문구가 양쪽에 있고 정확히 일치한 표본만 따로 중앙값을 계산한다. 기관 간 전제가 같다는 의미는 아니다. 원문 제목과 주소 변경도 분리하며 외부 문서에 접속하지 않는다.

[3360~3363차](https://github.com/whsmac/investlab-test-pages/commit/c3a59df43af93b87775d62c96877a3ec9b7a8145) 비교 가능한 그룹이 없는 조건은 일반 통계표와 별도로 표시한다. 발표가 있지만 모두 보류된 경우와 입력 자체가 없는 경우를 구분하고 조회 조건 변경 시 이전 보류 목록을 지운다.

## 검사

다섯 배치 모두 GitHub 격리 화면 143건과 Pilot 114건 및 3건을 통과했다. 3355차와 3363차 시나리오 검사는 각각 258건 통과했다. 실패와 건너뜀은 0건이다.

- 3346차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51535336375) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51535336292)
- 3351차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51535506795) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51535506803)
- 3355차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51535698196) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51535698211) · [시나리오](https://github.com/whsmac/investlab-test-pages/actions/runs/51535698148)
- 3359차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51535854911) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51535854881)
- 3363차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51536020570) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51536020573) · [시나리오](https://github.com/whsmac/investlab-test-pages/actions/runs/51536020586)

로컬 기관 전망·그룹 요약·수집 90건, 원장·요구사항 등 67건, 피드백 2건, TEST 기준 13건 통과. 핵심 73개 시험표 초안의 27-29에는 단위 및 화면 검사 파일 6개가 연결된다.

## 판정과 인계

27-29는 실제 기관 원문 및 최초 가용 시각과 정기 수집 근거가 미확인이라 P4 유지. 요구사항 587개 보존. P0 357 · P3 74 · P4 76 · P5 80. 핵심 잠정 56/73 · 운영수용 0. 핵심 시험은 2866차 후보 부분 확인이며 실데이터 읽기 전용 검증 미완료. 실사용 테스트와 TEST 검토 기준 미충족.

[1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md)을 유지한다. 수집 중인 항목·기간·필드를 포함해 기존 경로를 우선 사용한다. 이번 작업은 기존 코드와 합성 입력에 한정했다. 1단계 재수집·추가 검증, 신규 수집, DB 변경 없음. TEST 배포·main 병합·실제 이메일·모델 적용·OP-01~57·23-183·184·217 등 기존 보류 유지.
