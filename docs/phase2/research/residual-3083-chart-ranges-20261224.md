# 공통 그래프 표시 구간과 사례별 근거 연결

2026-12-24 KST · [3051차 기록](residual-3051-pattern-navigation-20261224.md) 후속 · 10, 23-116

## 사용 방법과 적용 범위

[3052~3056차](https://github.com/whsmac/investlab-test-pages/commit/a68c7a71c3092449379789c416202bec68017c83)에서 1~4개 관측점만 직접 선택한 상태에서 확대하면 5개로 늘어나던 오류를 수정했다. 5개 이하에서는 확대 버튼을 비활성화하고, 전체 구간에서는 축소 버튼을 비활성화한다. 한 칸씩 이동하거나 구간을 직접 정할 수 있다. 브라우저 확대용 Ctrl·Meta 휠과 가로 휠은 그래프 확대에서 제외한다.

- ‘구간 되돌리기’와 ‘구간 다시 실행’은 해당 그래프의 표시 구간만 이동한다. 최근 30회까지 현재 화면 메모리에 남는다. 슬라이더를 한 번 끄는 동안의 이동은 하나로 묶는다. 이전 구간에서 새 구간으로 바꾸면 이후 이력은 지워진다.
- ‘초기 기간’은 해당 그래프를 열었을 때 설정된 기간, ‘전체 기간’은 입력된 좌표 전체다. 두 버튼의 결과도 되돌릴 수 있다. 그래프 재생성이나 초기 조건 교체 시 이전 이력은 이어 쓰지 않는다.
- 표시 범위만 바꿀 때 원래 연구 구간, 사례 선정, 만기 평가, 거래·비용 및 통계를 다시 계산하지 않는다. D+n은 입력 순번으로 처리한다. 없는 관측을 채우지 않는다.

## 새로 연결한 그래프 18곳

|구현 차수|화면과 그래프|수|확인한 범위|
|---|---|---:|---|
|[3057~3062](https://github.com/whsmac/investlab-test-pages/commit/2611aca12a6b8029b89b92124eb48c4508d695cc)|09 복합 유사패턴 중앙 경로, 10 장기보유·전략 누적수익, 13 보고서 시장전망|3|표시 기간 변경과 결과표·기여액·보고서 요약 유지|
|3057~3062 구현, [3063~3065](https://github.com/whsmac/investlab-test-pages/commit/2932563e6f36ce6c112b32db2cfcc45a926b0aff) 시험|09 기록 당시 예상·실제 경로, 누적 주가 경로 오차, 누적 위험 오차|3|합성 8건에서 그래프별 독립 범위, 지수 교체 후 이력 초기화. 항목 찾기에 이력 조건과 전략 선택 추가|
|[3066~3069](https://github.com/whsmac/investlab-test-pages/commit/e46b736202bd86571d905926a93783795be51fcf)|08 사례 상세 기준 종가 100 비교 및 과거 이동평균|2|D0 좌표 유지, 이후 구간에 현재 관측 없음, 재검색 연결 유지|
|[3070~3073](https://github.com/whsmac/investlab-test-pages/commit/d27add97256ddcf859f7d2020e30f9c519a7d6e0)|09 중첩 비교, 후속 경로, 현재·후속 통합 경로, 상대 거래량|4|표시 사례 전환 시 중첩·통합 구간과 전체 표본 통계 유지. 상대 거래량은 비교 가능한 입력이 있을 때만 표시|
|[3074~3077](https://github.com/whsmac/investlab-test-pages/commit/5b61a4fb017975b7ffded51c69d26445092d18eb)|08 평가 점수 이력 및 지표별 추이|2|상세 선택 시 구간 폭을 유지하며 이동. 누락일은 과거 평가를 이월하지 않고 원래 시점의 근거로 연결|
|[3078~3081](https://github.com/whsmac/investlab-test-pages/commit/0ba7d610fa4ee34a70eb71d97a9a2cd23d094dd1)|09 사례 상세의 현재·과거 환산 및 실제 입력 가격|4|원래 첫 종가와 공통 환산축 유지, 날짜별 사건 표시와 되돌리기|

## 시험 기록

로컬 표시 구간 12건 통과. GitHub 화면 시험은 [3056차](https://github.com/whsmac/investlab-test-pages/actions/runs/51475337285), [3062차](https://github.com/whsmac/investlab-test-pages/actions/runs/51475740536), [3065차](https://github.com/whsmac/investlab-test-pages/actions/runs/51476726096), [3069차](https://github.com/whsmac/investlab-test-pages/actions/runs/51476895166), [3073차](https://github.com/whsmac/investlab-test-pages/actions/runs/51477127742), [3077차](https://github.com/whsmac/investlab-test-pages/actions/runs/51478198418) 각각 133/133 통과. [3062차 파동 연구](https://github.com/whsmac/investlab-test-pages/actions/runs/51475740545) 77건 통과. 반복된 시험 수를 합산하지 않는다.

[3081차 133/134](https://github.com/whsmac/investlab-test-pages/actions/runs/51478499811/job/159085003603)에서 키보드 이동 시험이 종가 설명 대신 첫 번째 문단인 기간 안내를 읽었다. [3082차 e6c703f](https://github.com/whsmac/investlab-test-pages/commit/e6c703f377d55b5e91c2c750d9ac3c7fcbfbf7be)에서 그래프 내부의 실시간 설명으로 검사 대상을 지정하고 기존 직전 관측값 검사를 유지했다. [화면 134/134](https://github.com/whsmac/investlab-test-pages/actions/runs/51479561371/job/159088516085), [Pilot 단위 114건·브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51479561351) 통과. 추가된 사건 표시 시험은 390·1280px에서 현재·과거 4개 가격 그래프를 한 날짜로 좁힌 다음 되돌려 해당 날짜의 사건과 원래 목록을 대조한다.

## 3083차 인수인계

- 원장·요구사항 67건, 피드백·TEST 기준 9건 통과. 587개 원문 보존. 10과 23-116의 작업 이력만 갱신했다. 18곳은 이번에 표시 구간 조작을 연결한 그래프의 수다. 두 요구사항은 전체 별도 차트 적용과 실제 기기 확인이 남아 P4 유지.
- 다음에는 별도 SVG로 구현한 국면·기관 전망 전제·금리 비교의 시계열과 기간 선택이 필요 없는 분포·구성도를 구분해 빠진 조작을 확인한다. PC·모바일 브라우저 모사를 실제 기기 인수로 산입하지 않는다.
- 신규 외부 자료가 필요하지 않아 [인계 원칙](../DEVELOPMENT_HANDOFF.md)에 따라 1단계 시세 자료를 재수집하거나 추가 검증하지 않았다. 합성 자료로 조작 시험을 진행했고 새 수집 경로나 저장소를 만들지 않았다.
- 개발 완료 356/587, 핵심 수정요청 잠정 56/73, 운영수용 0. 2866차 후보 핵심 시험 부분 확인과 실자료 읽기 전용 검증 미완료를 유지한다. 실사용 테스트 준비와 TEST 검토가 모두 미충족이며 배포·main 병합, 모델 적용, 실제 이메일 발송과 기존 보류 사항에 변화가 없다.
