# 21-12 · 승인 SEP 공식 발표의 공통 모듈 기준일 참조 · 2026-12-25 KST

기준 [ba474b3](https://github.com/whsmac/investlab-test-pages/commit/ba474b30cd57998db9489d988c7b6f4bdfc21730), 직전 21-14·22-11 정확 [UI Chromium 179/179 실패0 skip0](https://github.com/whsmac/investlab-test-pages/actions/runs/51721307820/job/159888390387), [Pilot 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51721307802), 2026-12-25 KST.

새 독립 기능 결손: 이전 공통 08/10/11 기관 연구 참조는 별도 개인 지수전망 JSON만 가능하고 09/12는 공식 거시 전망 판본의 동일 선택 기준 자동 참조가 없었음. [27-29 승인 SEP 판본](hansuk-approval-20261225-revision-sep.md) 및 [기존 표 1 데이터](../../../src/analysis/phase2-official-sep-data.mjs) 그대로 읽기; 실제 원본/실측 가용성/1단계 시세 재수집·재검증, 신규 DB 쓰기, 모델 적용 없음. 기관 화면 이외 5개 모듈의 **거시 전망 참조**를 같은 [공통 계약](../../../src/analysis/phase2-official-sep-context.mjs) 및 [UI](../../../src/ui/phase2-official-sep-context-panel.mjs)에 연결(자동 분석 입력/예측/위험/경보 아님).

| 화면 | 실제 선택 기준·연결 위치 |
|---|---|
| 08 시장 종합현황 | 기존 NDX/SPX 관측일 배열(동일일 합침, 서로 다른 일자 분리); [기존 개인 기관 참조 패널](../../../src/ui/phase2-institution-local-context-panel.mjs), 승인 공개판/개인 입력 독립 |
| 09 유사패턴 | 성공한 패턴 분석 queryEnd, [선택/초기화](../../../src/ui/pattern-research-page.mjs) |
| 10 중장기 | 성공한 사용자 시나리오의 baseDate, 공통 참조 및 취소 초기화 |
| 11 이벤트 | 선택한 실제 관측일/지정 사건 날짜, 공통 참조 및 선택 해제 초기화 |
| 12 예측성과 | 성공한 선택 기준 baseDate 및 입력시각에 동결된 asOf, [조회/자료 철회/오류 초기화](../../../src/ui/phase2-forecast-view-panel.mjs) |

기준일의 UTC 시작 이전에 공식 발표문 시각을 만족한 확보 판본만 표시(당일 장중 시각 추정 금지). 예: 2026-09-16에는 공개 이전으로 미표시, 2026-09-17에는 [2026-09-16 표 1](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20260916.htm), 2026-12-09에는 동일 9월판, 2026-12-10에는 [2026-12-09 표 1](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20261209.htm). 기준연도·다음연도만 확보 표 1 내에서 표시, 없으면 대체 금지. 실제 최초 가용시각·전체 출시 일정·실제 예측성과 및 지수 전망으로 해석 금지. 12 입력 평가 기준시각 보존. 모듈/기준일 선택 해제 및 변경에 따라 기존 참조 제거. 링크만 표시하고 렌더링 중 외부 원문 접근 없음. 위 날짜·근거는 원래 승인 발표문과 기존 데이터에 연결.

[단위](../../../tests/phase2-official-sep-context.test.mjs), 기존 기관 참조·사건 SEP·승인 경계·요구사항 구조·연계 검사 포함 로컬 54/54 통과 실패0(2026-12-25 KST); [새 다섯 화면 브라우저 시험](../../../tests/phase2-official-sep-context.browser.test.mjs) 구문 확인 및 [격리 UI workflow](../../../.github/workflows/test-phase2-ui-revision.yml) 명시 호출 추가, 기존 Playwright 1.56.1 유지. 로컬 브라우저 실행 파일 부재(직전 작업 확인)로 재시도하지 않음; 정확 신규 SHA CI 결과 대기. 08·09·10·11·12 자동 표시 경계 및 대조 데이터는 신규 근거, 13 공동지식 실제 자료 생산자·전 모듈 동일 공통 DB 자동 연계 및 실제 인수 미검증으로 21-12 P4 유지. 21-14·22-11 기존 P3 잔여 유지. 1.5·2.5는 기록만. 판정 370/587, 핵심57/73, 운영수용0, 실사용/TEST 검토 미충족. 배포·main·실제 발송·미승인 수집·결제/권한·모델·OP 보류 유지.
