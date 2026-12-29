# InvestLab 2.5 후속 개발 검증 기록

2026-12-29 · 전용 브랜치 `feature/phase25-market-forecast-08` · 시작점 `a91d952`

## 08~12 공통 모델과 실제 입력

**제안**으로 기존 유사 구간 중앙값 v1과 트래커 가중 중앙값 v1을 유지한다. 08에서 선택한 모델은 같은 탭의 09~11에 이어진다. 12는 발행 기록이 있는 모델을 각각 조회한다. 실제 발행 이후의 적중률은 관측을 기다려야 한다.

트래커 등록부의 47개 항목을 한 번씩 검사한다. 기존 20거래일 가격 패턴과 10거래일 전망 기간을 유지한다. 각 사례 종료 시점과 현재 시점에 각각 알려진 직전 두 관측의 방향을 비교한다. 동일 방향은 +1, 반대 방향은 −1, 보합 또는 누락은 0으로 계산한다. 한 지표의 여러 값은 지표 안에서 먼저 평균한다. 사례 가중치는 1에 방향 일치도 평균의 절반을 더한다. 20개 미만의 사례 또는 2개 미만의 적격 지표로는 전망을 발행하지 않는다. 제안 산식의 예측력 개선은 검증 전이다.

[기존 Pages 실행](https://github.com/whsmac/investlab-test-pages/actions/runs/52480173370)의 산출물 18127396919를 재사용했다. 기준일은 2026-12-28이다. 공개 호스트에 직접 접속하는 검증은 포함하지 않았다.

| 항목 | 결과 |
|---|---|
| 트래커 실제 입력 | 미국 10년물 금리, WTI, S&P 500, 나스닥100 · Yahoo Finance 보고 |
| USD/KRW | 최근 두 관측이 연준 H.10과 Yahoo로 달라 제외 |
| 나머지 42개 | 현재 공개 입력에 이력 없음. 일부 1.5 개인 자료는 모델 사용 불가로 명시됨 |
| 전체 입력 시험 | 가상 자료에서 47개 적용. 금은 트래커 외 항목으로 제외 |
| NDX +10거래일 추정 | 기존 28,105.51 · 가중 28,187.16 |
| SPX +10거래일 추정 | 기존 7,529.91 · 가중 7,539.51 |

공개 종가는 관측일 기준으로 정렬하며 최초 장중 입수 시점을 보증하지 않는다. 대안 정의와 모델 사용 금지 자료는 배제한다. 11의 접힌 입력 내역에 사용값과 출처, 기준일, 보고·추정, 제외 사유별 건수가 표시된다.

## 14 기관 원문 단계

[기존 2단계 근거](https://github.com/whsmac/investlab-test-pages/blob/01217f25ab26c1dea5b6c5b400ac16b654118e4e/docs/phase2/institution-evidence-samples-20261215.json)를 사용했다. Goldman Sachs Research의 2026년 말 S&P 500 추정 목표는 [4월 24일 기준 7,600](https://www.goldmansachs.com/insights/articles/us-stocks-forecast-to-rise-in-2026), [5월 26일 기준 8,000](https://www.goldmansachs.com/insights/articles/s-and-p-500-forecast-to-climb-as-earnings-growth-powers-stocks-higher)이다. 기사일은 각각 4월 29일과 5월 28일이다. 단일 기관의 과거 공개 요약이며 최신치, 독립 검증된 연구 보고서, 두 기관 간 비교로 해석할 수 없다. 목표 시점은 연말까지만 알려져 있어 특정 거래일 전망과 구분했다. 기관 도메인이 환경 허용 목록에 없어 추가 원문을 내려받지 않았다. 13의 원문 업로드에 공개 HTTPS 출처 링크를 함께 기록할 수 있다.

## 계정과 알림

- 10은 사용자가 본인 원장 읽기를 선택할 때 기존 로그인과 검증된 원장 조회 경로를 쓴다. 계좌별 기준일 잔고를 계산하며 계정이 바뀌거나 탭을 숨기면 불러온 잔고를 해제한다. 실제 계정 대신 모의 클라이언트로 검증했다.
- 13은 소유자가 선택한 자료만 지정 계정에 공유하고 해제하는 클라이언트와 검토용 SQL을 포함한다. 클라이언트 연결은 기본 비활성이다. 격리된 PostgreSQL에서 익명·제3자 차단, 소유자 위조 차단, 수신자 수정·삭제 차단, 소유자 해제를 검증했다. 서버 적용과 실제 계정 간 전달은 보류했다. 해제 전에 보관한 사본은 회수할 수 없다.
- **제안**으로 08이 화면에 보이고 조건이 등록된 동안 한 시간마다 기존 로더로 판정한다. 탭이 닫히면 동작하지 않는다. 이메일·카카오톡·문자·자동 주문 경로는 없다.

## 주간·월간 레포트

**제안** 시각은 한국시간 화요일 09시와 매월 3일 09시다. 활성 프로세스는 매시간 직전 주·직전 월 자료를 확인한다. 자료 지연 시 다음 점검에서 재시도한다. 기존 공개 지수 파일만 읽고 개인 자료를 포함하지 않는다. 동일한 기간은 덮어쓰지 않는다. 예약 실행은 로컬에서 시험했고 운영 프로세스는 등록하지 않았다.

단일 실행은 아래와 같다. 로컬 타이머 실행은 마지막에 `--watch`를 추가한다. 출력 위치는 공개 사이트 폴더 밖에 둔다.

```sh
node scripts/phase25-report-schedule.mjs /path/to/pages/data /path/to/private-drafts
```

실제 산출물에서 12월 21~24일 주간 브리핑과 11월 월간 회의 레포트를 생성했다. 재실행 시 두 건 모두 기존 파일을 보존했다.

## 재현

Node.js와 Chromium, Python Playwright 환경에서 실행한다. PostgreSQL 테스트는 격리된 PGlite에만 적용한다.

```sh
npm install --prefix /tmp/invest25-db --ignore-scripts --no-audit --no-fund @electric-sql/pglite@0.3.15
NODE_PATH=/tmp/invest25-db/node_modules node --test tests/optional/phase25-sharing-db.mjs
node --test tests/phase25*.test.mjs tests/{historical-patterns,phase15-application-integration,phase15-analytics,phase15-market-trends,phase15-fed-briefing}.test.mjs
python tests/phase25_browser.py
python tests/phase25_browser.py /path/to/pages/data
```

64개 테스트를 통과했다. 브라우저에서는 가상 자료와 기존 게시 파일을 분리해 08~14 및 가중 모델 선택 이후 09~12를 확인했다. 게시 파일에는 기존 유효기간 검사를 적용한다.
