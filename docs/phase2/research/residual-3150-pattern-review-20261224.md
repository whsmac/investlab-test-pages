# 3150차 유사사례 추적과 종합현황 조회 실패 처리

2026-12-24 KST · [3137차 인계](residual-3137-schedules-history-20261224.md) 후속

## 20-5 최초 검색조건과 사례별 거리

- [3138~3141차](https://github.com/whsmac/investlab-test-pages/commit/454a53ae3f74c034b792f8371e08442ea0626d66) 분석할 때 검색조건을 보존한다. 날짜 편집 중이거나 화면 조건이 달라지면 기록을 중단한다. 최초 기록과 비교할 때 실제 적용 이평선, 거래량 포함 여부, 가중치 등 달라진 항목을 표시한다.
- 최초 검색조건 복원은 적용된 종료일과 이력을 유지한다. 종목·출처·가격 기준이 다르거나 관측 길이가 부족하면 복원하지 않는다. 직접 지정한 길이와 여섯 선택값을 복원한 뒤 자동 기록을 끄고 재분석을 기다린다. 이전 결과를 새 기록에 넣지 않는다.
- [3146~3148차](https://github.com/whsmac/investlab-test-pages/commit/5f16af9622ed9dd61d857f1eab86e53850448b6e) 최초 사례별로 인접한 저장 기록 양쪽에서 거리가 확인된 쌍만 비교한다. 최대 감소·증가 구간을 선택하면 종료일 행으로 이동한다. 동률은 첫 구간을 표시한다. 순위 제외와 거리 미확인은 구분한다. 저장 간격이 다를 수 있어 하루 변화율로 해석할 수 없다.
- 원발표 자료의 최초 가용 시각과 정기 서버 추적은 미확인이다. P4 유지.

## 15 조회 실패와 복구

[3142~3145차](https://github.com/whsmac/investlab-test-pages/commit/3cc50f5c7c1ba4502c221557e688fff4cff887af) 08은 기존 게시 경로에서 사용자 조회당 한 번만 요청한다. 대기 중 중복 클릭을 차단하고 15초가 지나거나 로컬 파일을 선택하면 요청을 취소한다. 이전 차트와 기준일을 지우고 응답 순서가 뒤집혀도 최신 선택을 유지한다. 실패 시각은 화면에서 확인한 한국시간이다. 서버 분석일시는 계속 미확인으로 둔다.

12는 기존 2단계 고정 결과 세 파일에 한해 502·503·504 응답에 Retry-After가 없는 경우 400ms 후 한 번 재시도한다. 파일별 전체 제한은 15초다. 404·형식 오류·시세 원본은 자동 재시도 대상에서 제외한다. 고정 연구 범위 조회가 실패해도 독립적인 모델 비교는 유지한다. 정기 분석·결과 저장·서버 오류 기록과 자동 성과 검증은 미완료다. P4 유지.

## 검사 및 인계

[3141차](https://github.com/whsmac/investlab-test-pages/actions/runs/51498768407), [3145차](https://github.com/whsmac/investlab-test-pages/actions/runs/51498964357), [3148차](https://github.com/whsmac/investlab-test-pages/actions/runs/51499243322) 화면 검사에서 각각 142/143건 통과. 조건 변경으로 결과 영역을 숨기면 그 안에 있던 복원 버튼까지 사라졌다. [3149차](https://github.com/whsmac/investlab-test-pages/commit/21ef5768f266446105e056fa6552aa0832bdc085)에서 버튼·조건 요약·날짜 편집 안내를 분석 입력부로 옮겼다. 기준 기록이 없는 동안 복원 영역은 숨긴다. 3145차에서 종합현황의 404·503·로컬 전환 검사는 통과했다.

3149차 [화면 143/143](https://github.com/whsmac/investlab-test-pages/actions/runs/51499620421), [파동 77/77](https://github.com/whsmac/investlab-test-pages/actions/runs/51499620400), [Pilot 단위 114/114 및 브라우저 3/3](https://github.com/whsmac/investlab-test-pages/actions/runs/51499620408) 통과. 날짜 편집 중 복원 차단, 20거래일에서 최초 직접 지정 37거래일 복원, 종료일과 기존 이력 유지, 자동 추가 해제 및 거리 변화 구간 이동을 확인했다.

로컬 유사사례·구간·그래프 74건, 추가 변경 후 추적 22건, 고정 연구 결과·지수 조회 15건, 원장·요구사항 67건, 피드백·TEST 기준 11건 통과. 중복 범위는 합산하지 않는다.

다음 실사용 후보를 고정할 때 15에 tests/fixed-review-read.test.mjs, tests/market-inflection-history.test.mjs, tests/market-overview.browser.test.mjs, tests/model-review.browser.test.mjs를 포함한다. 20-5는 기존 추적·구간·화면 검사와 tests/phase2-pattern-replay.test.mjs를 연결한다. 같은 후보의 실행 근거로 대조한다. 기존 2866차 후보의 부분 확인 상태는 유지한다.

원문 587건 보존. P0 357 · P3 74 · P4 76 · P5 80. 핵심 잠정 56/73 · 운영수용 0. 실자료 읽기 전용 검증 미완료. 실사용 준비와 TEST 검토 모두 미충족. [인계 원칙](../DEVELOPMENT_HANDOFF.md)에 따라 1단계 자료를 재수집하거나 추가 검증하지 않았다. 신규 수집·운영 변경 없음. TEST 배포·main 병합·실제 발송·모델 적용·23-183·184·217 등 기존 보류 유지.
