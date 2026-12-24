# 3430차 이벤트 후속 결과와 거래일 목록 변경 대조

2026-12-24 KST · [3410차 인계](residual-3410-report-recovery-20261224.md) 후속

## 23-177 목표일 도래와 거래일 대조

[3411~3415차](https://github.com/whsmac/investlab-test-pages/commit/61f882f944641bf9123ae86389884ef67f2d38af) 시장 주요 이벤트 연구의 목록 전체 후속 관측 현황에서 이전 기준일 다음 날부터 대조 기준일까지 목표일이 있는 사건을 집계한다. 일치만 있는 사건, 일치와 보류가 함께 있는 사건, 보류만 있는 사건을 구분한다. 각 사건은 한 번만 세고 보류 구간은 1·3·5·10·20·60번째 관측별로 따로 센다. 목표일 미확정과 미래 구간은 도래 건수에서 뺀다. 보류 구간에서는 수익률과 낙폭 경로를 표시하지 않는다.

[3416~3420차](https://github.com/whsmac/investlab-test-pages/commit/9fad6a72ec30f2b3aec702434a84ba5d55512b38) 현재 사건 목록과 종가, 대조 기준일을 고정하고 같은 거래소의 이전 거래일 파일을 선택해 변경 내역을 확인한다. 이전 파일의 확보 시각은 현재 파일보다 빨라야 한다. 새로 일치, 일치 해제, 기타 변경을 분리하고 양쪽에 목표일이 있을 때만 날짜 이동을 집계한다. 이전 파일을 지우거나 잘못된 자료로 바꾸면 비교 내용을 지우고 현재 결과는 유지한다.

[3421~3424차](https://github.com/whsmac/investlab-test-pages/commit/42cc1fe98b754de3614c85598e9f329f14aff88f) 두 파일이 모두 수록한 기간에서 한쪽에만 있는 날짜를 구분한다. 날짜 목록은 30개씩 표시하며 대조 기준일 이후 날짜를 명시한다. 사건일부터 대조한 구간에서 처음 나타난 목록 차이를 표시한다. 수록 기간만 늘어난 경우 새 거래일로 보지 않는다. 이 대조는 공식 거래일 확인이나 과거 시점 원본 복원이 아니다.

## 23-45 통계 표본 변화

[3425~3429차](https://github.com/whsmac/investlab-test-pages/commit/aa31c9735905dbe3114f5a48880059fc959f4594) 두 목록에 같은 60번째 관측 기준을 적용해 여섯 기간 공통 표본과 수익률·종가 비중복 표본의 편입 및 제외 사건을 각각 표시한다. 더 앞선 사건이 복원되면 이후 사건의 관측일이 그대로여도 표본에서 제외될 수 있다. 이때 표본 수가 같아도 교체된 사건을 표시하고, 각 사건별로 기간 미충족·기준 종가 공유·구간 중첩 및 먼저 선택된 사건일을 구분한다.

## 검사

로컬 이벤트 탐색 80건과 원장·요구사항·통합·사건군·복합 사건·연구 노트 144건 통과.
네 버전 모두 GitHub 격리 화면 148건과 Pilot 단위 114건·화면 3건 통과. 이동평균 구조 검사는 차례로 166·168·170·172건 통과. 실패·건너뜀 0건.

- 3415차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51548640015) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51548640164) · [이동평균 구조](https://github.com/whsmac/investlab-test-pages/actions/runs/51548640214)
- 3420차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51548879939) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51548879938) · [이동평균 구조](https://github.com/whsmac/investlab-test-pages/actions/runs/51548879944)
- 3424차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51549034265) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51549034277) · [이동평균 구조](https://github.com/whsmac/investlab-test-pages/actions/runs/51549034345)
- 3429차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51549245748) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51549245744) · [이동평균 구조](https://github.com/whsmac/investlab-test-pages/actions/runs/51549245732)

## 판정과 인계

공식 거래일·실제 정기 실행이 미확인인 23-177은 P4, 실제 원인 독립성이 미확인인 23-45는 P3 유지. 기존 구현 위치가 이미 연결돼 있어 두 항목의 작업 목록만 갱신했다. 587건 보존. P0 357 · P3 74 · P4 76 · P5 80. 잠정 핵심 56/73, 운영수용 0. 공식 핵심 시험은 2866차 후보 부분 확인이며 3378차 예비 결과를 이월하지 않는다. 실데이터 읽기 전용 검증 미완료. 실사용 테스트·TEST 검토 기준 미충족.

[1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md)에 따라 수집 중인 자료를 포함해 기존 경로를 우선한다. 이번 작업은 합성 입력에 한정했다. 1단계 재수집·추가 검증, 신규 외부 수집, DB 변경 없음. TEST 배포·main 병합·실제 이메일·모델 적용·OP-01~57·23-183·184·217 등 보류 유지.
